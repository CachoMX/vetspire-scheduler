<?php
/**
 * [vetspire_scheduler] shortcode: renders the widget container and
 * enqueues front-end assets with the widget configuration.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class VSPS_Shortcode {

	const LAYOUTS = array( 'full', 'bar', 'calendar', 'float' );

	/** '' means "same layout as desktop"; anything unknown falls back to that. */
	public static function valid_mobile_layout( $layout ) {
		$layout = sanitize_key( (string) $layout );
		return in_array( $layout, self::LAYOUTS, true ) ? $layout : '';
	}

	/**
	 * The two layout keys of a widget's config. `layoutMobile` is only sent
	 * when it differs from the desktop layout, so the widget's JS has nothing
	 * to switch for a single-layout widget.
	 */
	public static function layout_config( $layout, $layout_mobile ) {
		$layout = strtolower( (string) $layout );
		$layout = in_array( $layout, self::LAYOUTS, true ) ? $layout : 'full';
		$mobile = self::valid_mobile_layout( $layout_mobile );
		$config = array( 'layout' => $layout );
		if ( '' !== $mobile && $mobile !== $layout ) {
			$config['layoutMobile'] = $mobile;
		}
		return $config;
	}

	public static function init() {
		add_shortcode( 'vetspire_scheduler', array( __CLASS__, 'render' ) );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'register_assets' ) );
	}

	public static function register_assets() {
		wp_register_style(
			'vsps-scheduler',
			VSPS_PLUGIN_URL . 'assets/css/scheduler.css',
			array(),
			VSPS_VERSION
		);
		wp_register_script(
			'vsps-scheduler',
			VSPS_PLUGIN_URL . 'assets/js/scheduler.js',
			array(),
			VSPS_VERSION,
			true
		);

		// The #vsps-book external trigger is meant to work from a link ANYWHERE
		// on the site -- a "Book Online" nav item shows on every page, while
		// the shortcode itself might only be embedded on the homepage. That
		// only works if the script (and something for it to open) is present
		// on every front-end page, not only the one the shortcode renders on.
		// This runs on every page load, so only do it once the plugin actually
		// has somewhere to book. render() below ALSO enqueues + localizes for
		// whichever page DOES carry the shortcode (using that instance's own
		// location, which can differ from the site default) -- WordPress's
		// wp_localize_script() concatenates raw script text rather than
		// merging data on a second call for the same object name, so
		// whichever call runs later (render()'s, since shortcodes process
		// after this wp_enqueue_scripts hook) fully REPLACES this one; render()
		// includes the same defaultWidget shape too so that doesn't matter.
		$settings    = vsps_get_settings();
		$location_id = VSPS_Pims_Registry::id_for_js( $settings['default_location'] );
		if ( $location_id ) {
			wp_enqueue_style( 'vsps-scheduler' );
			wp_enqueue_script( 'vsps-scheduler' );
			wp_localize_script( 'vsps-scheduler', 'vspsConfig', array_merge(
				self::common_config( $settings ),
				array( 'defaultWidget' => self::default_widget_config( $settings, $location_id ) )
			) );
		}
	}

	/** The restUrl/analytics/i18n data every page needs, shortcode or not. */
	private static function common_config( array $settings ) {
		// Only fetched (12 h cache) when a clinic actually asks the question.
		$fields   = VSPS_Fields::resolve( $settings );
		$referral = $fields['referral']['show'] ? VSPS_Fields::referral_sources() : array();
		$pronouns = array();
		foreach ( VSPS_Fields::PRONOUNS as $value => $label ) {
			$pronouns[] = array( 'id' => $value, 'name' => $label );
		}
		return array(
			'restUrl'   => esc_url_raw( rest_url( 'vetspire/v1' ) ),
			'analytics' => (int) $settings['analytics_enabled'],
			// Funnel events for the hub: only sent when there is a hub to deliver them to.
			'events'    => '' !== VSPS_Hub::key() ? 1 : 0,
			// 'request' = the clinic confirms each booking (Nectar); changes the success message.
			'booking'   => VSPS_Pims_Registry::booking_mode( $settings['pims'] ),
			'choices'   => array(
				'referral' => $referral,
				// Empty = the widget's own Dog / Cat / Other.
				'species'  => VSPS_Fields::species_options(),
				'titles'   => VSPS_Fields::TITLES,
				'pronouns' => $pronouns,
			),
			'i18n'      => array(
				'loading'        => __( 'Loading available times…', 'vetspire-scheduler' ),
				'lookingUp'      => __( 'Looking up your account…', 'vetspire-scheduler' ),
				'noOptions'      => __( 'Online booking is not available right now. Please call the clinic.', 'vetspire-scheduler' ),
				'loadFailed'     => __( 'Could not load booking options. Please call the clinic.', 'vetspire-scheduler' ),
				'timesFailed'    => __( 'Could not load times. Please try again later.', 'vetspire-scheduler' ),
				'noTimes'        => __( 'No online times available in the next %d days. Please call the clinic.', 'vetspire-scheduler' ),
				'apptType'       => __( 'Appointment Type', 'vetspire-scheduler' ),
				'selectOne'      => __( 'Select One', 'vetspire-scheduler' ),
				'selectTypeFirst' => __( 'Please select an appointment type first.', 'vetspire-scheduler' ),
				'open'           => __( 'open', 'vetspire-scheduler' ),
				'today'          => __( 'Today', 'vetspire-scheduler' ),
				'tomorrow'       => __( 'Tomorrow', 'vetspire-scheduler' ),
				'firstName'      => __( 'First name', 'vetspire-scheduler' ),
				'lastName'       => __( 'Last name', 'vetspire-scheduler' ),
				'email'          => __( 'Email', 'vetspire-scheduler' ),
				'phone'          => __( 'Phone', 'vetspire-scheduler' ),
				'petName'        => __( 'Pet name', 'vetspire-scheduler' ),
				'species'        => __( 'Pet type', 'vetspire-scheduler' ),
				'dog'            => __( 'Dog', 'vetspire-scheduler' ),
				'cat'            => __( 'Cat', 'vetspire-scheduler' ),
				'other'          => __( 'Other', 'vetspire-scheduler' ),
				'reason'         => __( 'Reason for visit', 'vetspire-scheduler' ),
				'requiredNote'   => __( 'Indicates a required field', 'vetspire-scheduler' ),
				// Field errors; {label} is the field's own label, {min}/{max} its limits.
				'errorPrefix'      => __( 'Error:', 'vetspire-scheduler' ),
				'errRequired'      => __( 'Please fill in {label}.', 'vetspire-scheduler' ),
				'errChoose'        => __( 'Please choose an option for {label}.', 'vetspire-scheduler' ),
				'errSex'           => __( "Please choose your pet's sex from the dropdown options.", 'vetspire-scheduler' ),
				'errEmailRequired' => __( 'Please enter your email address.', 'vetspire-scheduler' ),
				'errEmail'         => __( 'Please enter a valid email address, like name@example.com.', 'vetspire-scheduler' ),
				'errPhone'         => __( 'Please enter a valid 10-digit phone number, beginning with the area code.', 'vetspire-scheduler' ),
				'errLast4'         => __( 'Please enter the last 4 digits of the primary phone number the clinic has on file, using numbers only.', 'vetspire-scheduler' ),
				'errNumber'        => __( 'Please enter a number from {min} to {max} for {label}.', 'vetspire-scheduler' ),
				'errDate'          => __( 'Please enter a complete date for {label}.', 'vetspire-scheduler' ),
				'errDateFuture'    => __( 'Please enter a date that is not in the future for {label}.', 'vetspire-scheduler' ),
				'errDateRange'     => __( 'Please enter a valid date for {label}.', 'vetspire-scheduler' ),
				'errBirthDate'     => __( "Please enter a valid date for your pet's birth.", 'vetspire-scheduler' ),
				'errFormat'        => __( 'Please check the format of {label}.', 'vetspire-scheduler' ),
				'errWhole'         => __( 'Please enter a whole number for {label}, like 3.', 'vetspire-scheduler' ),
				'errAge'           => __( "Please enter your pet's age in years, months or both. A best guess is fine.", 'vetspire-scheduler' ),
				'address1'       => __( 'Street address', 'vetspire-scheduler' ),
				'address2'       => __( 'Apt / Suite', 'vetspire-scheduler' ),
				'city'           => __( 'City', 'vetspire-scheduler' ),
				'state'          => __( 'State', 'vetspire-scheduler' ),
				'zip'            => __( 'ZIP code', 'vetspire-scheduler' ),
				'phoneAlt'       => __( 'Emergency phone', 'vetspire-scheduler' ),
				'emailSecondary' => __( 'Secondary email', 'vetspire-scheduler' ),
				'referral'       => __( 'How did you hear about us?', 'vetspire-scheduler' ),
				'title'          => __( 'Title', 'vetspire-scheduler' ),
				'pronouns'       => __( 'Pronouns', 'vetspire-scheduler' ),
				'ownerDob'       => __( 'Your date of birth', 'vetspire-scheduler' ),
				'businessName'   => __( 'Business name', 'vetspire-scheduler' ),
				'clientNotes'    => __( 'Notes for the clinic', 'vetspire-scheduler' ),
				'mixed'          => __( 'Mixed breed?', 'vetspire-scheduler' ),
				'birthDate'      => __( "Pet's birth date", 'vetspire-scheduler' ),
				'weight'         => __( 'Weight', 'vetspire-scheduler' ),
				'weightUnit'     => __( 'Unit', 'vetspire-scheduler' ),
				'color'          => __( 'Color', 'vetspire-scheduler' ),
				'microchip'      => __( 'Microchip number', 'vetspire-scheduler' ),
				'petNotes'       => __( 'Notes about your pet', 'vetspire-scheduler' ),
				'cancel'         => __( 'Cancel', 'vetspire-scheduler' ),
				'confirm'        => __( 'Confirm Booking', 'vetspire-scheduler' ),
				'booking'        => __( 'Booking…', 'vetspire-scheduler' ),
				'sending'        => __( 'Sending… this can take a few seconds.', 'vetspire-scheduler' ),
				'serverError'    => __( 'Something went wrong on our side. Please try again in a moment, or call the clinic.', 'vetspire-scheduler' ),
				'requested'      => __( '✅ Request sent!', 'vetspire-scheduler' ),
				'requestedNote'  => __( 'The clinic will confirm your appointment by email or phone.', 'vetspire-scheduler' ),
				'booked'         => __( "✅ You're booked!", 'vetspire-scheduler' ),
				'confirmationTo' => __( 'A confirmation will be sent to your email. See you soon!', 'vetspire-scheduler' ),
				'close'          => __( 'Close', 'vetspire-scheduler' ),
				'bookingFailed'  => __( 'Booking failed. Please try another time or call the clinic.', 'vetspire-scheduler' ),
				'at'             => __( 'at', 'vetspire-scheduler' ),
				'viewAll'        => __( 'View All', 'vetspire-scheduler' ),
				'bookOnline'     => __( 'Book Online', 'vetspire-scheduler' ),
				'firstAvailable' => __( 'Book First Available Appointment', 'vetspire-scheduler' ),
				/* translators: %s: appointment type name, e.g. "Wellness Appointment". */
				'firstAvailableType' => __( 'Book First Available %s', 'vetspire-scheduler' ),
				'moreAppointments' => __( 'More available appointments »', 'vetspire-scheduler' ),
				'showingTimesFor' => __( 'Showing available times for', 'vetspire-scheduler' ),
				'back'           => __( '‹ Back', 'vetspire-scheduler' ),
				'nextAvailable'  => __( 'Next Available Appointment', 'vetspire-scheduler' ),
				/* translators: %s: appointment type name, e.g. "Wellness Appointment". */
				'nextAvailableType' => __( 'Next Available %s', 'vetspire-scheduler' ),
				/* translators: %s: the appointment type's name, e.g. "Wellness". */
				'typeConfirmText' => __( 'The time you have selected is for the following appointment type: %s. Please confirm this choice or select another:', 'vetspire-scheduler' ),
				/* translators: %s: the appointment type's name, e.g. "Wellness". */
				'typeConfirmYes' => __( 'Yes, book %s', 'vetspire-scheduler' ),
				'typeChooseAnother' => __( 'Choose another appointment type', 'vetspire-scheduler' ),
				'chooseAnother'  => __( 'Choose Another Time', 'vetspire-scheduler' ),
				'slotGoneMessage' => __( 'The appointment time you selected is no longer available. Please choose another.', 'vetspire-scheduler' ),
				'earlierDates'   => __( 'Earlier dates', 'vetspire-scheduler' ),
				'laterDates'     => __( 'Later dates', 'vetspire-scheduler' ),
				'moreDates'      => __( 'More dates', 'vetspire-scheduler' ),
				'searchingDates' => __( 'Looking for open times %s…', 'vetspire-scheduler' ),
				'hoursTitle'     => __( 'Hours', 'vetspire-scheduler' ),
				'reviews'        => __( 'Google Reviews', 'vetspire-scheduler' ),
				'directions'     => __( 'Get Directions', 'vetspire-scheduler' ),
				'callUs'         => __( 'Call Us', 'vetspire-scheduler' ),
				'haveVisited'    => __( 'Have you visited us before?', 'vetspire-scheduler' ),
				'returningClient' => __( "Yes — I'm a returning client", 'vetspire-scheduler' ),
				'newClient'      => __( "No — I'm a new client", 'vetspire-scheduler' ),
				'emailAtClinic'  => __( 'Email you use at the clinic', 'vetspire-scheduler' ),
				'continueBtn'    => __( 'Continue', 'vetspire-scheduler' ),
				'notFoundEmail'  => __( "We couldn't find that email — let's book you as a new client.", 'vetspire-scheduler' ),
				'lookupFailed'   => __( 'Lookup is unavailable right now — you can continue as a new client.', 'vetspire-scheduler' ),
				'whosVisit'      => __( 'Who is this visit for?', 'vetspire-scheduler' ),
				'aNewPet'        => __( '+ A new pet', 'vetspire-scheduler' ),
				'bookingFor'     => __( 'Booking for', 'vetspire-scheduler' ),
				'addingPetTo'    => __( 'Adding a new pet to the account for', 'vetspire-scheduler' ),
				'last4Label'     => __( 'Last 4 digits of the primary phone on file', 'vetspire-scheduler' ),
				'cantVerify'     => __( "Can't verify? Book with the full form instead", 'vetspire-scheduler' ),
				'breed'          => __( 'Breed', 'vetspire-scheduler' ),
				'sexLabel'       => __( 'Sex', 'vetspire-scheduler' ),
				'male'           => __( 'Male', 'vetspire-scheduler' ),
				'female'         => __( 'Female', 'vetspire-scheduler' ),
				'ageYears'       => __( 'Age in years', 'vetspire-scheduler' ),
				'ageMonths'      => __( 'Age in months', 'vetspire-scheduler' ),
				'petAge'         => __( "Pet's age", 'vetspire-scheduler' ),
				'ageYearsUnit'   => __( 'years', 'vetspire-scheduler' ),
				'ageMonthsUnit'  => __( 'months', 'vetspire-scheduler' ),
				'ageHint'        => __( 'Whole numbers. A best guess is fine.', 'vetspire-scheduler' ),
				'ageHintRequired' => __( 'Required: years, months or both. A best guess is fine.', 'vetspire-scheduler' ),
				'errAgeMonths'    => __( 'Please add the months for a pet under 1 year old.', 'vetspire-scheduler' ),
				'neuteredQ'      => __( 'Spayed / Neutered?', 'vetspire-scheduler' ),
				'yes'            => __( 'Yes', 'vetspire-scheduler' ),
				'no'             => __( 'No', 'vetspire-scheduler' ),
			),
		);
	}

	/**
	 * A ready-to-book config for the #vsps-book trigger to synthesize a
	 * standalone lightbox on a page that has no shortcode/widget markup at
	 * all -- the site's default location/layout/branding, same shape as the
	 * per-instance config the shortcode below writes into data-vsps-config.
	 */
	private static function default_widget_config( array $settings, $location_id ) {
		return array(
			'locationId'    => $location_id,
			'typeIds'       => array(),
			'days'          => 7,
			'horizonDays'   => 30,
			'mode'          => 'book',
			'linkUrl'       => '',
			'layout'        => 'full',
			'defaultTypeId' => VSPS_Pims_Registry::id_for_js( $settings['default_type'] ),
			'fields'        => VSPS_Fields::for_widget( VSPS_Fields::resolve( $settings ) ),
			'variant'      => '',
			'primaryColor' => $settings['primary_color'],
			'title'        => __( 'Book an Appointment', 'vetspire-scheduler' ),
		);
	}

	public static function render( $atts ) {
		$settings = vsps_get_settings();
		// The Settings "On phones" layout belongs to the Settings layout: an
		// instance that picks a different layout="..." (an inline full/calendar
		// embed) keeps it on phones unless it also says layout_mobile="...".
		// layout="..." equal to the Settings one still follows the setting.
		$own_layout     = is_array( $atts ) && isset( $atts['layout'] )
			&& strtolower( (string) $atts['layout'] ) !== $settings['layout'];
		$default_mobile = $own_layout ? '' : $settings['layout_mobile'];
		$atts           = shortcode_atts( array(
			'location_id'          => $settings['default_location'],
			'appointment_type_ids' => '',
			'days'                 => 7,        // days per page of the date strip
			'max_days'             => 30,       // how far ahead the strip can page (cap 60)
			'mode'                 => 'book',   // book | link
			'link_url'             => '',
			'title'                => __( 'Book an Appointment', 'vetspire-scheduler' ),
			'layout'               => $settings['layout'], // full | bar | calendar | float
			'layout_mobile'        => $default_mobile, // same set, shown at phone widths; '' = same as layout
			'variant'              => '',       // a = minimal form, b = with optional questions
			'primary'              => '',       // "1" = the #vsps-book external trigger targets THIS instance
		), $atts, 'vetspire_scheduler' );

		$location_id = VSPS_Pims_Registry::id_for_js( $atts['location_id'] );
		if ( ! $location_id ) {
			return current_user_can( 'manage_options' )
				? '<p><em>[vetspire_scheduler] needs a location_id (or set a default in Settings → Vetspire Scheduler).</em></p>'
				: '';
		}

		$type_ids = array_values( array_filter( array_map( array( 'VSPS_Pims_Registry', 'id_for_js' ), explode( ',', $atts['appointment_type_ids'] ) ) ) );
		$mode     = 'link' === $atts['mode'] ? 'link' : 'book';

		wp_enqueue_style( 'vsps-scheduler' );
		wp_enqueue_script( 'vsps-scheduler' );
		// WordPress's localize() concatenates raw script text rather than
		// merging data ("var vspsConfig = {...}; var vspsConfig = {...};"),
		// and the shortcode's own do_shortcode() call runs after
		// register_assets()'s wp_enqueue_scripts hook -- so whatever this
		// call writes always wins and fully REPLACES register_assets()'s
		// object, defaultWidget included. Include it here too (built from
		// THIS instance's own resolved location, layout, etc. -- a sensible
		// fallback if the #vsps-book trigger is used on this same page but
		// for some reason no on-page Widget ends up in primaryWidget()'s
		// list, e.g. a data-vsps-noinit preview instance).
		wp_localize_script( 'vsps-scheduler', 'vspsConfig', array_merge(
			self::common_config( $settings ),
			array( 'defaultWidget' => self::default_widget_config( $settings, $location_id ) )
		) );

		$variant = in_array( strtolower( $atts['variant'] ), array( 'a', 'b' ), true ) ? strtolower( $atts['variant'] ) : '';
		// Settings → Booking Form decides which fields show and which are
		// required; variant "a"/"b" (A/B test) narrows or widens that set.
		$fields = VSPS_Fields::for_widget( VSPS_Fields::resolve( $settings, $variant ) );

		$days_per_page = min( 14, max( 1, absint( $atts['days'] ) ) );
		$config = array_merge( array(
			'locationId'    => $location_id,
			'typeIds'       => $type_ids,
			'days'          => $days_per_page,
			'horizonDays'   => min( 60, max( $days_per_page, absint( $atts['max_days'] ) ) ),
			'mode'          => $mode,
			'linkUrl'       => esc_url_raw( $atts['link_url'] ),
			'defaultTypeId' => VSPS_Pims_Registry::id_for_js( $settings['default_type'] ),
			'fields'        => $fields,
			'variant'       => $variant,
		), self::layout_config( $atts['layout'], $atts['layout_mobile'] ) );

		$style = '--vsps-primary:' . esc_attr( $settings['primary_color'] ) . ';';

		// On a page with several widgets, the #vsps-book external trigger (any
		// existing "Book Online" link pointed at "#vsps-book") opens the FIRST one
		// in the page's HTML by default; add primary="1" to pin a specific instance
		// instead of relying on markup order.
		$primary_attr = ! empty( $atts['primary'] ) ? ' data-vsps-primary="1"' : '';

		return sprintf(
			'<div class="vsps-widget" style="%s" data-vsps-config="%s"%s><h3 class="vsps-title">%s</h3><div class="vsps-body"><p class="vsps-loading">Loading available times…</p></div></div>',
			esc_attr( $style ),
			esc_attr( wp_json_encode( $config ) ),
			$primary_attr,
			esc_html( $atts['title'] )
		);
	}
}
