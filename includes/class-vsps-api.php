<?php
/**
 * Vetspire adapter: server-side GraphQL client for the Vetspire API.
 * The API token is admin-level: it must NEVER reach the browser.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class VSPS_Api implements VSPS_Pims {

	private $token;
	private $endpoint;

	public function __construct( $token, $endpoint ) {
		$this->token    = $token;
		$this->endpoint = $endpoint;
	}

	public function platform() {
		return 'vetspire';
	}

	public function connection() {
		$data = $this->get_org_and_locations();
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		return array(
			'org'       => isset( $data['org']['name'] ) ? (string) $data['org']['name'] : '',
			'locations' => isset( $data['locations'] ) && is_array( $data['locations'] ) ? $data['locations'] : array(),
		);
	}

	/* ---------- booking (VSPS_Pims) ---------- */

	public function create_booking_client( array $args ) {
		return $this->create_client( self::client_input( $args ) );
	}

	public function create_booking_patient( array $client, array $args ) {
		$p     = $args['patient'];
		$input = array(
			'name'    => $p['name'],
			'species' => $p['species'],
		);
		if ( '' !== $p['breed'] ) {
			$input['breed'] = $p['breed'];
		}
		if ( '' !== $p['sex'] ) {
			$input['sex'] = $p['sex'];
		}
		if ( VSPS_Fields::has_age( $p ) ) {
			// Year, month AND day, flagged as estimated. Without a day Vetspire
			// keeps birthDate null: the header shows the age, but the patient's
			// Info page shows today's date with empty years/months/weeks boxes
			// and a "Missing DOB" badge (QC 2026-11-17). Today's day of the
			// month makes the estimate read exactly as given ("3 years 7 months").
			$tz                      = isset( $args['clinic_timezone'] ) ? $args['clinic_timezone'] : '';
			$born                    = VSPS_Fields::age_birth_date( isset( $p['age'] ) ? $p['age'] : '', isset( $p['age_months'] ) ? $p['age_months'] : '', null, $tz );
			$input['birthYear']      = $born['year'];
			$input['birthMonth']     = $born['month'];
			$input['birthDay']       = $born['day'];
			$input['isEstimatedAge'] = true;
		}
		if ( ! empty( $p['neutered'] ) ) {
			$input['neutered'] = 'yes' === $p['neutered'];
		}
		$input = array_merge( $input, self::patient_extras( $p ) );
		if ( isset( $input['birthDate'] ) ) {
			unset( $input['birthYear'], $input['birthMonth'], $input['birthDay'] );
		}
		$patient = $this->create_patient( $client['id'], $input );
		if ( is_wp_error( $patient ) || empty( $patient['id'] ) ) {
			return $patient;
		}
		// Weight is a vitals entry, not a patient field. Best effort: the pet
		// and appointment matter more than one measurement the clinic retakes.
		if ( ! empty( $p['weight'] ) ) {
			$weighed = $this->record_patient_weight( $patient['id'], $p['weight'], $p['weight_unit'] );
			if ( is_wp_error( $weighed ) ) {
				error_log( '[vetspire-scheduler] could not record weight for patient ' . $patient['id'] . ': ' . $weighed->get_error_code() );
			}
		}
		return $patient;
	}

	public function create_booking_appointment( array $booking ) {
		$input = array(
			'locationId'        => (string) $booking['location_id'],
			'appointmentTypeId' => (string) $booking['appointment_type_id'],
			'patientId'         => (string) $booking['patient_id'],
			'start'             => $booking['start'],
			'duration'          => (int) $booking['duration'],
			'bookedOnline'      => true,
			'sendConfirmation'  => true,
			'reason'            => $booking['reason'],
		);
		if ( '' !== (string) $booking['provider_id'] ) {
			$input['providerId'] = (string) $booking['provider_id'];
		}
		if ( '' !== (string) $booking['schedule_id'] ) {
			$input['scheduleId'] = (string) $booking['schedule_id'];
		}
		return $this->create_appointment( $input );
	}

	/** createClient input: the core fields plus whichever optional ones the visitor filled. */
	private static function client_input( array $args ) {
		$c      = $args['client'];
		$phones = array( array( 'value' => $c['phone'], 'preferred' => true ) );
		if ( ! empty( $c['phone_alt'] ) ) {
			$phones[] = array( 'value' => $c['phone_alt'], 'name' => 'Emergency' ); // Nectar's name for it (QC 2026-11-24)
		}
		$notes = 'Created via website online scheduler.';
		if ( ! empty( $c['notes'] ) ) {
			$notes .= "
Notes from the client: " . $c['notes'];
		}
		$input = array(
			'givenName'         => $c['given_name'],
			'familyName'        => $c['family_name'],
			'email'             => $c['email'],
			'phoneNumbers'      => $phones,
			'primaryLocationId' => (string) $args['location_id'],
			'notes'             => $notes,
		);
		$address = self::address_input( isset( $c['address'] ) ? $c['address'] : array() );
		if ( null !== $address ) {
			$input['addresses'] = array( $address );
		}
		$map = array(
			'email_secondary' => 'secondaryEmail',
			'referral_id'     => 'clientReferralSourceId',
			'title'           => 'title',
			'pronouns'        => 'pronouns',
			'owner_dob'       => 'dateOfBirth',
			'business_name'   => 'businessName',
		);
		foreach ( $map as $from => $to ) {
			if ( ! empty( $c[ $from ] ) ) {
				$input[ $to ] = $c[ $from ];
			}
		}
		return $input;
	}

	/**
	 * AddressInput for the visitor's address, or null when it is incomplete
	 * (an optional address can be half filled in).
	 */
	private static function address_input( $a ) {
		$a = is_array( $a ) ? $a : array();
		foreach ( array( 'line1', 'city', 'state', 'postal' ) as $key ) {
			if ( empty( $a[ $key ] ) ) {
				return null;
			}
		}
		return array_filter( array(
			'line1'      => (string) $a['line1'],
			'line2'      => isset( $a['line2'] ) ? (string) $a['line2'] : '',
			'city'       => (string) $a['city'],
			'state'      => (string) $a['state'],
			'postalCode' => (string) $a['postal'],
			'isPrimary'  => true,
			'use'        => 'HOME',
		), function ( $v ) {
			return '' !== $v;
		} );
	}

	/**
	 * Gives an existing client the address typed on the new-client form, but
	 * only when the client has NO address on file: an address already there is
	 * never replaced from the website (the clinic keeps that decision).
	 * The caller must have verified the phone on file first.
	 *
	 * @return string|WP_Error 'added', 'kept' (one on file) or 'none' (no complete address typed).
	 */
	public function fill_missing_client_address( array $client, array $args ) {
		$address = self::address_input( isset( $args['client']['address'] ) ? $args['client']['address'] : array() );
		if ( null === $address || empty( $client['id'] ) ) {
			return 'none';
		}
		if ( ! isset( $client['addresses'] ) || ! is_array( $client['addresses'] ) ) {
			// Unknown (the lookup did not say): never risk a duplicate.
			return 'kept';
		}
		if ( ! empty( $client['addresses'] ) ) {
			return 'kept';
		}
		$data = $this->request(
			'mutation ($clientId: ID!, $input: AddressInput) { addClientAddress(clientId: $clientId, input: $input) { id } }',
			array(
				'clientId' => (string) $client['id'],
				'input'    => $address,
			)
		);
		return is_wp_error( $data ) ? $data : 'added';
	}

	/**
	 * Saves what an owner already on file typed on the new-client form, only
	 * where the record has nothing: the owner's date of birth, and for a pet
	 * that was on file its sex, spay/neuter, birth date, color, microchip and
	 * weight. Each record is read first; a field with a value is left alone.
	 * The emergency phone is not added here: Vetspire replaces a client's
	 * whole phone list on update, and the numbers on file must not be at risk.
	 * The caller must have verified the primary phone first.
	 *
	 * @param string $patient_id '' when the pet was created by this booking.
	 * @return string|WP_Error 'filled' or 'none'.
	 */
	public function fill_missing_details( $client_id, $patient_id, array $args ) {
		$c      = isset( $args['client'] ) ? $args['client'] : array();
		$p      = isset( $args['patient'] ) ? $args['patient'] : array();
		$filled = false;

		if ( ! empty( $c['owner_dob'] ) ) {
			$data = $this->request( 'query ($id: ID!) { client(id: $id) { id dateOfBirth } }', array( 'id' => (string) $client_id ) );
			if ( is_wp_error( $data ) ) {
				return $data;
			}
			if ( ! empty( $data['client']['id'] ) && empty( $data['client']['dateOfBirth'] ) ) {
				$saved = $this->request(
					'mutation ($id: ID!, $input: ClientInput!) { updateClient(id: $id, input: $input) { id } }',
					array( 'id' => (string) $client_id, 'input' => array( 'dateOfBirth' => (string) $c['owner_dob'] ) )
				);
				if ( is_wp_error( $saved ) ) {
					return $saved;
				}
				$filled = true;
			}
		}

		$typed = array_filter( array(
			'sex'       => isset( $p['sex'] ) && in_array( $p['sex'], array( 'MALE', 'FEMALE' ), true ) ? $p['sex'] : '',
			'neutered'  => isset( $p['neutered'] ) && in_array( $p['neutered'], array( 'yes', 'no' ), true ) ? $p['neutered'] : '',
			'birthDate' => isset( $p['birth_date'] ) ? (string) $p['birth_date'] : '',
			'color'     => isset( $p['color'] ) ? (string) $p['color'] : '',
			'microchip' => isset( $p['microchip'] ) ? (string) $p['microchip'] : '',
		), 'strlen' );
		$weight = ! empty( $p['weight'] ) ? $p['weight'] : 0;
		if ( '' === (string) $patient_id || ( ! $typed && ! $weight ) ) {
			return $filled ? 'filled' : 'none';
		}
		$data = $this->request(
			'query ($id: ID!) { patient(id: $id) { id sex neutered birthDate color microchip latestWeight { value } } }',
			array( 'id' => (string) $patient_id )
		);
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		$on_file = isset( $data['patient'] ) && is_array( $data['patient'] ) ? $data['patient'] : array();
		if ( empty( $on_file['id'] ) ) {
			return $filled ? 'filled' : 'none';
		}
		$input = array();
		foreach ( $typed as $field => $value ) {
			$current = isset( $on_file[ $field ] ) ? $on_file[ $field ] : null;
			$blank   = null === $current || '' === $current || ( 'sex' === $field && 'UNKNOWN' === $current );
			if ( $blank ) {
				$input[ $field ] = 'neutered' === $field ? 'yes' === $value : $value;
			}
		}
		if ( $input ) {
			$saved = $this->request(
				'mutation ($id: ID!, $input: PatientInput!) { updatePatient(id: $id, input: $input) { id } }',
				array( 'id' => (string) $patient_id, 'input' => $input )
			);
			if ( is_wp_error( $saved ) ) {
				return $saved;
			}
			$filled = true;
		}
		if ( $weight && empty( $on_file['latestWeight']['value'] ) ) {
			$weighed = $this->record_patient_weight( $patient_id, $weight, isset( $p['weight_unit'] ) ? $p['weight_unit'] : 'LB' );
			if ( is_wp_error( $weighed ) ) {
				return $weighed;
			}
			$filled = true;
		}
		return $filled ? 'filled' : 'none';
	}

	/** createPatient extras beyond name/species/breed/sex/age/neutered. */
	private static function patient_extras( array $p ) {
		$out = array();
		if ( ! empty( $p['mixed'] ) ) {
			$out['isMixed'] = 'yes' === $p['mixed'];
		}
		if ( ! empty( $p['birth_date'] ) ) {
			// An exact birth date beats the "about N years" estimate from age.
			$out['birthDate']      = $p['birth_date'];
			$out['isEstimatedAge'] = false;
		}
		$map = array(
			'color'     => 'color',
			'microchip' => 'microchip',
			'notes'     => 'notes',
		);
		foreach ( $map as $from => $to ) {
			if ( ! empty( $p[ $from ] ) ) {
				$out[ $to ] = $p[ $from ];
			}
		}
		return $out;
	}

	/* ---------- raw Vetspire calls ---------- */

	/**
	 * Executes a GraphQL request.
	 *
	 * @return array|WP_Error Decoded `data` array on success.
	 */
	public function request( $query, $variables = array() ) {
		// Tests record which input fields each operation sends (contracts/*.inputs.json);
		// the function only exists in the test harness.
		if ( function_exists( 'vsps_record_operation' ) ) {
			vsps_record_operation( 'vetspire', $query, $variables );
		}
		$body = array( 'query' => $query );
		if ( ! empty( $variables ) ) {
			$body['variables'] = $variables;
		}

		$response = wp_remote_post( $this->endpoint, array(
			'timeout' => 20,
			'headers' => array(
				'Authorization' => $this->token,
				'Content-Type'  => 'application/json',
			),
			'body'    => wp_json_encode( $body ),
		) );

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$code = wp_remote_retrieve_response_code( $response );
		$json = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( 200 !== $code || null === $json ) {
			return new WP_Error( 'vsps_http', 'Vetspire API returned HTTP ' . $code );
		}
		if ( ! empty( $json['errors'] ) ) {
			$msg = isset( $json['errors'][0]['message'] ) ? $json['errors'][0]['message'] : 'GraphQL error';
			return new WP_Error( 'vsps_graphql', $msg, $json['errors'] );
		}
		return isset( $json['data'] ) ? $json['data'] : array();
	}

	/** Basic connectivity check; returns org + locations. */
	public function get_org_and_locations() {
		return $this->request( '{ org { id name } locations { id name timezone } }' );
	}

	public function get_location( $location_id ) {
		$data = $this->request(
			'query ($id: ID!) { location(id: $id) { id name timezone } }',
			array( 'id' => (string) $location_id )
		);
		return is_wp_error( $data ) ? $data : ( isset( $data['location'] ) ? $data['location'] : null );
	}

	/** Public clinic profile for the location drawer (address, phone, hours…). Already the normalized shape. */
	public function get_location_info( $location_id ) {
		$data = $this->request(
			'query ($id: ID!) {
				location(id: $id) {
					id name displayName timezone addressString phoneNumber
					latitude longitude googleLink url
					locationHours {
						mondayRanges tuesdayRanges wednesdayRanges thursdayRanges
						fridayRanges saturdayRanges sundayRanges
					}
				}
			}',
			array( 'id' => (string) $location_id )
		);
		return is_wp_error( $data ) ? $data : ( isset( $data['location'] ) ? $data['location'] : null );
	}

	/** Appointment types enabled for a location, online-bookable only. */
	public function get_bookable_types( $location_id ) {
		$data = $this->request(
			'query ($loc: ID!) { locationAppointmentTypes(locationId: $loc) { id name duration canBookOnline } }',
			array( 'loc' => (string) $location_id )
		);
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		$types = isset( $data['locationAppointmentTypes'] ) ? $data['locationAppointmentTypes'] : array();
		return array_values( array_filter( $types, function ( $t ) {
			return ! empty( $t['canBookOnline'] );
		} ) );
	}

	/** Available slots for one type on one date. */
	public function get_available_times( $location_id, $type_id, $date ) {
		$data = $this->request(
			'query ($loc: ID!, $type: ID!, $date: Date!) {
				availableTimes(locationId: $loc, appointmentTypeId: $type, date: $date) {
					time providerId scheduleId provider { id name }
				}
			}',
			array(
				'loc'  => (string) $location_id,
				'type' => (string) $type_id,
				'date' => $date,
			)
		);
		return is_wp_error( $data ) ? $data : ( isset( $data['availableTimes'] ) ? $data['availableTimes'] : array() );
	}

	/**
	 * The id of a live appointment this client (by email) already holds for this
	 * pet and appointment type at this location and exact start, or null. Lets a
	 * retry of a booking that already went through (slow response, second tab)
	 * confirm it instead of failing. Pet and type must match too: the same
	 * client booking a second pet at the same time is a different booking.
	 */
	public function find_client_appointment_at( $location_id, $start_iso, $email, $type_id, $pet_name ) {
		$start = strtotime( $start_iso );
		if ( false === $start || '' === trim( (string) $email ) || '' === (string) $type_id || '' === trim( (string) $pet_name ) ) {
			return null;
		}
		$data = $this->request(
			'query ($loc: ID!, $from: DateTime, $to: DateTime) {
				appointments(locationId: $loc, start: $from, end: $to, limit: 50) {
					id start deleted status type { id } patient { name client { email } }
				}
			}',
			array(
				'loc'  => (string) $location_id,
				'from' => gmdate( 'Y-m-d\TH:i:s\Z', $start - 60 ),
				'to'   => gmdate( 'Y-m-d\TH:i:s\Z', $start + 60 ),
			)
		);
		if ( is_wp_error( $data ) || empty( $data['appointments'] ) ) {
			return null;
		}
		foreach ( $data['appointments'] as $appt ) {
			$mail = isset( $appt['patient']['client']['email'] ) ? (string) $appt['patient']['client']['email'] : '';
			$live = empty( $appt['deleted'] ) && ! in_array( isset( $appt['status'] ) ? $appt['status'] : '', array( 'CANCELLED', 'NOSHOW' ), true );
			$same = 0 === strcasecmp( trim( $mail ), trim( $email ) )
				&& isset( $appt['type']['id'] ) && (string) $appt['type']['id'] === (string) $type_id
				&& isset( $appt['patient']['name'] ) && 0 === strcasecmp( trim( $appt['patient']['name'] ), trim( $pet_name ) );
			if ( $live && $same && strtotime( self::utc( $appt['start'] ) ) === $start ) {
				return (string) $appt['id'];
			}
		}
		return null;
	}

	/** Vetspire DateTime values may come without a zone suffix; they are UTC. */
	private static function utc( $value ) {
		return preg_match( '/(Z|[+-]\d\d:?\d\d)$/', (string) $value ) ? (string) $value : $value . 'Z';
	}

	/** Finds an existing client by exact email. Returns first match or null. */
	public function find_client_by_email( $email ) {
		$data = $this->request(
			'query ($email: String) {
				clients(filters: { email: $email }, limit: 5) {
					id email givenName familyName
					phoneNumbers { value }
					addresses { id }
					patients { id name isActive isDeceased }
				}
			}',
			array( 'email' => $email )
		);
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		$clients = isset( $data['clients'] ) ? $data['clients'] : array();
		foreach ( $clients as $client ) {
			if ( isset( $client['email'] ) && 0 === strcasecmp( $client['email'], $email ) ) {
				return $client;
			}
		}
		return null;
	}

	/**
	 * The client's preferred ("primary") phone(s), for the ownership check
	 * before a pet is added. Asked on its own, and only then, so a refusal of
	 * this query can never break the email lookup every booking depends on.
	 * Null when Vetspire doesn't say (error, or no number flagged): the caller
	 * then accepts any number on file, as before.
	 *
	 * @return array|null [ { value } ]
	 */
	public function primary_phones( array $client ) {
		if ( empty( $client['email'] ) || empty( $client['id'] ) ) {
			return null;
		}
		$data = $this->request(
			'query ($email: String) { clients(filters: { email: $email }, limit: 5) { id phoneNumbers { value preferred } } }',
			array( 'email' => (string) $client['email'] )
		);
		if ( is_wp_error( $data ) || empty( $data['clients'] ) || ! is_array( $data['clients'] ) ) {
			return null;
		}
		foreach ( $data['clients'] as $row ) {
			if ( ! isset( $row['id'] ) || (string) $row['id'] !== (string) $client['id'] ) {
				continue;
			}
			$primary = array();
			foreach ( isset( $row['phoneNumbers'] ) && is_array( $row['phoneNumbers'] ) ? $row['phoneNumbers'] : array() as $phone ) {
				if ( ! empty( $phone['preferred'] ) && isset( $phone['value'] ) ) {
					$primary[] = array( 'value' => (string) $phone['value'] );
				}
			}
			return $primary ? $primary : null;
		}
		return null;
	}

	public function create_client( $input ) {
		$data = $this->request(
			'mutation ($input: ClientInput) { createClient(input: $input) { id email givenName familyName } }',
			array( 'input' => $input )
		);
		return is_wp_error( $data ) ? $data : ( isset( $data['createClient'] ) ? $data['createClient'] : null );
	}

	public function create_patient( $client_id, $input ) {
		$data = $this->request(
			'mutation ($clientId: ID!, $input: PatientInput) { createPatient(clientId: $clientId, input: $input) { id name } }',
			array(
				'clientId' => (string) $client_id,
				'input'    => $input,
			)
		);
		return is_wp_error( $data ) ? $data : ( isset( $data['createPatient'] ) ? $data['createPatient'] : null );
	}

	/** The org's "how did you hear about us" options (id, name). */
	public function get_referral_sources() {
		$data = $this->request( '{ clientReferralSources { id name position } }' );
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		$list = isset( $data['clientReferralSources'] ) && is_array( $data['clientReferralSources'] ) ? $data['clientReferralSources'] : array();
		usort( $list, function ( $a, $b ) {
			return (int) ( isset( $a['position'] ) ? $a['position'] : 0 ) - (int) ( isset( $b['position'] ) ? $b['position'] : 0 );
		} );
		return $list;
	}

	/**
	 * The species this org allows: Vetspire Settings → "Restrict Species
	 * Selection", an org preference (`species_restrictions`) holding a comma
	 * list of lowercase species names. Each is returned in Vetspire's own
	 * spelling and order (the `species` list); a name Vetspire doesn't know is
	 * left out. No restriction set = an empty list (Dog / Cat / Other).
	 *
	 * @return array|WP_Error
	 */
	public function get_species() {
		$data = $this->request(
			'{ org { preferences(fields: ["species_restrictions"]) { name value } } species(activeOnly: true) { code label } }'
		);
		if ( is_wp_error( $data ) ) {
			return $data;
		}
		$value = '';
		$prefs = isset( $data['org']['preferences'] ) && is_array( $data['org']['preferences'] ) ? $data['org']['preferences'] : array();
		foreach ( $prefs as $pref ) {
			if ( isset( $pref['name'] ) && 'species_restrictions' === $pref['name'] && isset( $pref['value'] ) && is_string( $pref['value'] ) ) {
				$value = $pref['value'];
			}
		}
		$wanted = array();
		foreach ( explode( ',', $value ) as $name ) {
			$name = strtolower( trim( $name ) );
			if ( '' !== $name ) {
				$wanted[ $name ] = true;
			}
		}
		$out     = array();
		$species = isset( $data['species'] ) && is_array( $data['species'] ) ? $data['species'] : array();
		foreach ( $species as $row ) {
			$label = isset( $row['label'] ) ? trim( (string) $row['label'] ) : '';
			$code  = isset( $row['code'] ) ? strtolower( trim( (string) $row['code'] ) ) : '';
			// The preference has only been seen unset: accept the code as well as the label.
			if ( '' !== $label && ( isset( $wanted[ strtolower( $label ) ] ) || ( '' !== $code && isset( $wanted[ $code ] ) ) ) ) {
				$out[] = $label;
			}
		}
		return $out;
	}

	/** Weight lives in the patient's vitals, not on the patient record: recorded as its own entry. */
	public function record_patient_weight( $patient_id, $weight, $unit ) {
		$data = $this->request(
			'mutation ($patientId: ID!, $weight: Decimal!, $unit: WeightUnit!) {
				recordPatientWeight(patientId: $patientId, weight: $weight, weightUnit: $unit) { id }
			}',
			array(
				'patientId' => (string) $patient_id,
				'weight'    => (string) $weight,
				'unit'      => $unit,
			)
		);
		return is_wp_error( $data ) ? $data : true;
	}

	/** Appointments for a location within [start, end) (not used by the plugin itself). */
	public function get_appointments( $location_id, $start_iso, $end_iso ) {
		$data = $this->request(
			'query ($loc: ID!, $start: DateTime, $end: DateTime) {
				appointments(locationId: $loc, start: $start, end: $end, limit: 200, includeCompleted: true) {
					id start duration status isConfirmed bookedOnline reason insertedAt
					type { id name }
					provider { id name }
					patient { id name client { id givenName familyName email phoneNumbers { value } } }
				}
			}',
			array(
				'loc'   => (string) $location_id,
				'start' => $start_iso,
				'end'   => $end_iso,
			)
		);
		return is_wp_error( $data ) ? $data : ( isset( $data['appointments'] ) ? $data['appointments'] : array() );
	}

	public function update_appointment( $id, $input ) {
		$data = $this->request(
			'mutation ($id: ID!, $input: AppointmentInput!) {
				updateAppointment(id: $id, input: $input) { id start status isConfirmed }
			}',
			array(
				'id'    => (string) $id,
				'input' => $input,
			)
		);
		return is_wp_error( $data ) ? $data : ( isset( $data['updateAppointment'] ) ? $data['updateAppointment'] : null );
	}

	public function create_appointment( $input ) {
		$data = $this->request(
			'mutation ($input: AppointmentInput!) {
				createAppointment(input: $input) { id start status patient { id name } }
			}',
			array( 'input' => $input )
		);
		return is_wp_error( $data ) ? $data : ( isset( $data['createAppointment'] ) ? $data['createAppointment'] : null );
	}
}
