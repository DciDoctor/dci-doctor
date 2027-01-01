'use strict';
// A # marks one complete group of digits (channel, cylinder, index, etc.).
const greekTemplates={
 "wheel speed fl": "Ταχύτητα εμπρός αριστερού τροχού",
 "wheel speed fr": "Ταχύτητα εμπρός δεξιού τροχού",
 "wheel speed rl": "Ταχύτητα πίσω αριστερού τροχού",
 "wheel speed rr": "Ταχύτητα πίσω δεξιού τροχού",
 "yaw speed": "Ρυθμός περιστροφής γύρω από τον κατακόρυφο άξονα",
 "front left door opened": "Εμπρός αριστερή πόρτα ανοιχτή",
 "front right door opened": "Εμπρός δεξιά πόρτα ανοιχτή",
 "rear left door opened": "Πίσω αριστερή πόρτα ανοιχτή",
 "rear right door opened": "Πίσω δεξιά πόρτα ανοιχτή",
 "adc battery voltage#": "Τάση μπαταρίας · κανάλι #",
 "adc battery current": "Ρεύμα μπαταρίας",
 "adc battery temp": "Θερμοκρασία μπαταρίας",
 "ih evap temp": "Θερμοκρασία εξατμιστή κλιματισμού",
 "ih left solar level": "Ηλιακή ακτινοβολία αριστερά",
 "ih right solar level": "Ηλιακή ακτινοβολία δεξιά",
 "can rx emm canhs r # ih left solar level": "Ηλιακή ακτινοβολία αριστερά · EMM #",
 "can rx emm canhs r # ih right solar level": "Ηλιακή ακτινοβολία δεξιά · EMM #",
 "egr valve position setpoint value": "Στόχος θέσης βαλβίδας EGR",
 "engine coolant temperature": "Θερμοκρασία ψυκτικού κινητήρα",
 "engine speed": "Στροφές κινητήρα",
 "vehicle speed": "Ταχύτητα οχήματος",
 "estimated effective engine torque": "Εκτιμώμενη ωφέλιμη ροπή κινητήρα",
 "battery voltage": "Τάση μπαταρίας",
 "total vehicle distance": "Συνολική απόσταση οχήματος",
 "oil temperature engine": "Θερμοκρασία λαδιού κινητήρα",
 "fuel temperature": "Θερμοκρασία καυσίμου",
 "atmospheric pressure": "Ατμοσφαιρική πίεση",
 "accelerator pedal voltage track #": "Τάση πεντάλ γκαζιού · κανάλι #",
 "freon pressure sensor voltage": "Τάση αισθητήρα πίεσης ψυκτικού μέσου κλιματισμού",
 "atmospheric pressure sensor voltage": "Τάση αισθητήρα ατμοσφαιρικής πίεσης",
 "sensors supply voltage #": "Τάση τροφοδοσίας αισθητήρων #",
 "idle engine speed setpoint": "Στόχος στροφών ρελαντί",
 "ccsl cruise control speed setpoint": "CCSL · Ρυθμισμένη ταχύτητα αυτόματου πιλότου",
 "engine torque without gearbox request": "Ροπή κινητήρα χωρίς αίτημα κιβωτίου",
 "ccsl steering wheel push buttons voltage": "CCSL · Τάση πλήκτρων τιμονιού",
 "displayed vehicle speed received on the can network": "Ένδειξη ταχύτητας οχήματος από το δίκτυο CAN",
 "heating glow plugs pwm command": "Εντολή PWM προθερμαντήρων",
 "alternator power": "Ισχύς εναλλάκτη",
 "requested idle speed setpoint for lcv's accessories": "Στόχος ρελαντί κατόπιν αιτήματος εξοπλισμού ελαφρού επαγγελματικού οχήματος",
 "effective engine torque target requested by real pedal and virtual acc cc sl drivers": "Στόχος ωφέλιμης ροπής από το πεντάλ και τα συστήματα ACC/CC/SL",
 "effective engine torque setpoint requested by real pedal and virtual acc cc sl drivers": "Τιμή αναφοράς ωφέλιμης ροπής από το πεντάλ και τα συστήματα ACC/CC/SL",
 "minimum engine torque": "Ελάχιστη ροπή κινητήρα",
 "maximum engine torque": "Μέγιστη ροπή κινητήρα",
 "maximum engine torque with dynamic limitations": "Μέγιστη ροπή κινητήρα με δυναμικούς περιορισμούς",
 "engine torque losses": "Απώλειες ροπής κινητήρα",
 "final indicated torque raw": "Τελική ενδεικνυόμενη ροπή · ανεπεξέργαστη τιμή",
 "final indicated torque target": "Τελικός στόχος ενδεικνυόμενης ροπής",
 "final indicated torque setpoint": "Τελική τιμή αναφοράς ενδεικνυόμενης ροπής",
 "brake pedal duration of the close active switch blocked": "Πεντάλ φρένου · διάρκεια εμπλοκής διακόπτη ενεργού με κλειστή επαφή",
 "brake pedal duration of the open active switch blocked": "Πεντάλ φρένου · διάρκεια εμπλοκής διακόπτη ενεργού με ανοικτή επαφή",
 "maximum duration of resume button pressed": "Μέγιστη διάρκεια πατήματος πλήκτρου επαναφοράς ταχύτητας",
 "maximum duration of set + button pressed": "Μέγιστη διάρκεια πατήματος πλήκτρου SET +",
 "maximum duration of set button pressed": "Μέγιστη διάρκεια πατήματος πλήκτρου SET −",
 "maximum duration of suspend button pressed": "Μέγιστη διάρκεια πατήματος πλήκτρου προσωρινής διακοπής",
 "accelerated idle speed requested by air conditioning": "Αυξημένες στροφές ρελαντί που ζητά ο κλιματισμός",
 "alternator load": "Φορτίο εναλλάκτη",
 "vehicle milage at last injector change": "Ένδειξη χιλιομετρητή στην τελευταία αλλαγή μπεκ",
 "owe # last stored values of total distance vehicle for each oil drain #": "OWE · Χιλιομετρητής στις # τελευταίες αλλαγές λαδιού · εγγραφή #",
 "owe # last stored values of remaining potential kilometers for each oil drain #": "OWE · Υπολειπόμενα χιλιόμετρα στις # τελευταίες αλλαγές λαδιού · εγγραφή #",
 "owe total vehicle distance stored at the last oil dilution alert": "OWE · Χιλιομετρητής στην τελευταία ειδοποίηση αραίωσης λαδιού",
 "owe total vehicle distance stored at the last pre alert": "OWE · Χιλιομετρητής στην τελευταία προειδοποίηση",
 "owe first number of vehicle kilometers for the remaining potential calculation": "OWE · Αρχική ένδειξη χιλιομετρητή για τον υπολογισμό υπολειπόμενης ζωής λαδιού",
 "owe current vehicle kilometers for the remaining potential calculation": "OWE · Τρέχουσα ένδειξη χιλιομετρητή για τον υπολογισμό υπολειπόμενης ζωής λαδιού",
 "owe total vehicle distance at the last oil drain": "OWE · Χιλιομετρητής στην τελευταία αλλαγή λαδιού",
 "owe oil temperature for oil wear estimation on previous engine off": "OWE · Θερμοκρασία λαδιού κατά το προηγούμενο σβήσιμο για την εκτίμηση φθοράς",
 "owe oil kilometer value for the first reference point for dilution potential kilometer calculation": "OWE · Πρώτο σημείο αναφοράς χιλιομέτρων για τον υπολογισμό αραίωσης λαδιού",
 "owe oil kilometer value for the second reference point for dilution potential kilometer calculation": "OWE · Δεύτερο σημείο αναφοράς χιλιομέτρων για τον υπολογισμό αραίωσης λαδιού",
 "owe current oil dilution rate for oil wear estimation": "OWE · Τρέχον ποσοστό αραίωσης για την εκτίμηση φθοράς λαδιού",
 "angular position of engine": "Γωνιακή θέση κινητήρα",
 "requested speed setpoint for fsl function": "Ζητούμενη ταχύτητα για τη λειτουργία FSL",
 "power consumed by ptc": "Κατανάλωση ισχύος PTC",
 "pwm diagnosis signal of the heating glow plugs": "Διαγνωστικό σήμα PWM προθερμαντήρων",
 "maximum vehicle speed to authorize commercial vehicle accessories accelerated idle speed": "Μέγιστη ταχύτητα οχήματος που επιτρέπει αυξημένο ρελαντί για τον επαγγελματικό εξοπλισμό",
 "mil on kilometric information for obd certification": "Χιλιόμετρα με αναμμένη λυχνία MIL για πιστοποίηση OBD",
 "kilometric offset for obd certification for diagnosis launching": "Διόρθωση απόστασης για έναρξη διάγνωσης πιστοποίησης OBD",
 "relative air conditioning pressure": "Σχετική πίεση κυκλώματος κλιματισμού",
 "integral torque correction idle speed regulator": "Ολοκληρωτική διόρθωση ροπής ρυθμιστή ρελαντί",
 "owe vehicle kilometer when the alert appears": "OWE · Χιλιομετρητής κατά την εμφάνιση της ειδοποίησης",
 "oil potential kilometers during \"one by one km\" decrementation": "Υπολειπόμενα χιλιόμετρα λαδιού κατά τη μείωση ανά χιλιόμετρο",
 "interval time in full load mode": "Χρονικό διάστημα σε πλήρες φορτίο",
 "interval time between two regenerations": "Χρονικό διάστημα μεταξύ δύο αναγεννήσεων",
 "boost pressure": "Πίεση υπερπλήρωσης",
 "boost pressure setpoint": "Στόχος πίεσης υπερπλήρωσης",
 "boost pressure pwm command diesel": "Εντολή PWM πίεσης υπερπλήρωσης πετρελαιοκινητήρα",
 "inlet throttle relative position": "Σχετική θέση πεταλούδας εισαγωγής",
 "inlet throttle position setpoint": "Στόχος θέσης πεταλούδας εισαγωγής",
 "inlet throttle pwm command": "Εντολή PWM πεταλούδας εισαγωγής",
 "egr valve position": "Θέση βαλβίδας EGR",
 "egr valve position setpoint": "Στόχος θέσης βαλβίδας EGR",
 "egr valve pwm command": "Εντολή PWM βαλβίδας EGR",
 "intake manifold pressure": "Πίεση πολλαπλής εισαγωγής",
 "intake air temperature": "Θερμοκρασία αέρα εισαγωγής",
 "egr valve saturation value": "Τιμή κορεσμού βαλβίδας EGR",
 "mass air flow": "Παροχή μάζας αέρα",
 "mass air flow setpoint": "Στόχος παροχής μάζας αέρα",
 "inlet throttle position sensor voltage": "Τάση αισθητήρα θέσης πεταλούδας εισαγωγής",
 "estimated mass air flow": "Εκτιμώμενη παροχή μάζας αέρα",
 "egr valve position sensor voltage": "Τάση αισθητήρα θέσης βαλβίδας EGR",
 "inlet throttle valve offset first opened learning": "Απόκλιση πεταλούδας εισαγωγής · πρώτη εκμάθηση ανοικτής θέσης",
 "inlet throttle valve offset last opened learning": "Απόκλιση πεταλούδας εισαγωγής · τελευταία εκμάθηση ανοικτής θέσης",
 "inlet throttle valve offset first closed learning": "Απόκλιση πεταλούδας εισαγωγής · πρώτη εκμάθηση κλειστής θέσης",
 "inlet throttle valve offset last closed learning": "Απόκλιση πεταλούδας εισαγωγής · τελευταία εκμάθηση κλειστής θέσης",
 "egr valve offset last learning": "Απόκλιση βαλβίδας EGR · τελευταία εκμάθηση",
 "egr valve offset first learning": "Απόκλιση βαλβίδας EGR · πρώτη εκμάθηση",
 "soot mass in csf": "Μάζα αιθάλης στο φίλτρο σωματιδίων",
 "simulated soot mass in csf": "Προσομοιωμένη μάζα αιθάλης στο φίλτρο σωματιδίων",
 "estimated soot mass left in csf during regeneration": "Εκτιμώμενη υπολειπόμενη αιθάλη στο φίλτρο κατά την αναγέννηση",
 "csf volumic air flow before an after sales regeneration": "Ογκομετρική παροχή αέρα στο φίλτρο πριν από αναγέννηση συνεργείου",
 "csf volumic air flow after an after sales regenaration": "Ογκομετρική παροχή αέρα στο φίλτρο μετά από αναγέννηση συνεργείου",
 "csf upstream temperature setpoint": "Στόχος θερμοκρασίας πριν από το φίλτρο σωματιδίων",
 "csf differential pressure before after sales regeneration": "Διαφορική πίεση φίλτρου πριν από αναγέννηση συνεργείου",
 "csf differential pressure after after sales regeneration": "Διαφορική πίεση φίλτρου μετά από αναγέννηση συνεργείου",
 "temperature before turbine setpoint": "Στόχος θερμοκρασίας πριν από την τουρμπίνα",
 "temperature before turbine": "Θερμοκρασία καυσαερίων πριν από την τουρμπίνα",
 "temperature before turbine sensor voltage": "Τάση αισθητήρα θερμοκρασίας πριν από την τουρμπίνα",
 "csf downstream temperature": "Θερμοκρασία μετά το φίλτρο σωματιδίων",
 "csf upstream temperature": "Θερμοκρασία πριν από το φίλτρο σωματιδίων",
 "csf upstream pressure sensor voltage": "Τάση αισθητήρα πίεσης πριν από το φίλτρο σωματιδίων",
 "csf volumic air flow": "Ογκομετρική παροχή αέρα στο φίλτρο σωματιδίων",
 "pressure before turbine": "Πίεση πριν από την τουρμπίνα",
 "inlet throttle upstream temperature": "Θερμοκρασία πριν από την πεταλούδα εισαγωγής",
 "csf history # last values of vehicle mileage for each csf state machine transition #": "Ιστορικό φίλτρου · Χιλιομετρητής στις # τελευταίες αλλαγές κατάστασης · εγγραφή #",
 "csf history # last values of vehicle mileage for each check temperature request #": "Ιστορικό φίλτρου · Χιλιομετρητής στα # τελευταία αιτήματα ελέγχου θερμοκρασίας · εγγραφή #",
 "csf history # last stored values of vehicule mileage for each regeneration failure #": "Ιστορικό φίλτρου · Χιλιομετρητής στις # τελευταίες αποτυχίες αναγέννησης · εγγραφή #",
 "csf history # last stored values of vehicule mileage for each road request #": "Ιστορικό φίλτρου · Χιλιομετρητής στα # τελευταία αιτήματα πορείας · εγγραφή #",
 "csf history # last stored values of soot mass for each distance step #": "Ιστορικό φίλτρου · Μάζα αιθάλης στα # τελευταία βήματα απόστασης · εγγραφή #",
 "csf history # last stored values of soot mass for each check temperature request #": "Ιστορικό φίλτρου · Μάζα αιθάλης στα # τελευταία αιτήματα ελέγχου θερμοκρασίας · εγγραφή #",
 "csf history # last stored values of relative soot mass for each distance step #": "Ιστορικό φίλτρου · Σχετική μάζα αιθάλης στα # τελευταία βήματα απόστασης · εγγραφή #",
 "egr cooling bypass pwm command": "Εντολή PWM παράκαμψης ψυγείου EGR",
 "throttle valve voltage command": "Εντολή τάσης πεταλούδας",
 "total vehicle distance at the last anti jamming activation": "Χιλιομετρητής στην τελευταία ενεργοποίηση αποτροπής εμπλοκής",
 "estimated csf downstream pressure": "Εκτιμώμενη πίεση μετά το φίλτρο σωματιδίων",
 "intake manifold pressure learned value": "Τιμή πίεσης πολλαπλής εισαγωγής από εκμάθηση",
 "boost pressure correction learned value": "Διόρθωση πίεσης υπερπλήρωσης από εκμάθηση",
 "intake air temperature averaged for csf": "Μέση θερμοκρασία αέρα εισαγωγής για το φίλτρο σωματιδίων",
 "csf progress level of the after sales regeneration": "Πρόοδος αναγέννησης φίλτρου στο συνεργείο",
 "csf duration of the last regeneration": "Διάρκεια τελευταίας αναγέννησης φίλτρου",
 "csf elapsed time since the last regeneration": "Χρόνος από την τελευταία αναγέννηση φίλτρου",
 "oil dilution rate": "Ποσοστό αραίωσης λαδιού",
 "csf reference soot mass corrected for msot offset computation": "Διορθωμένη μάζα αιθάλης αναφοράς για υπολογισμό απόκλισης MSOT",
 "csf particulate filter soot mass": "Μάζα αιθάλης φίλτρου σωματιδίων",
 "csf estimated soot mass offset for cold start conditions": "Εκτιμώμενη διόρθωση μάζας αιθάλης για ψυχρή εκκίνηση",
 "csf time corrected for soot mass offset computation for cold start conditions since the last key on": "Διορθωμένος χρόνος από το άνοιγμα ανάφλεξης για διόρθωση μάζας αιθάλης σε ψυχρή εκκίνηση",
 "csf offset for simulated soot mass": "Διόρθωση προσομοιωμένης μάζας αιθάλης",
 "csf memorized soot mass left in csf after a regeneration": "Αποθηκευμένη υπολειπόμενη μάζα αιθάλης μετά από αναγέννηση",
 "csf threshold on estimated combusted soot mass for regeneration end detection": "Όριο εκτιμώμενης καμένης αιθάλης για ανίχνευση τέλους αναγέννησης",
 "csf threshold on estimated combusted soot mass for partial regeneration detection": "Όριο εκτιμώμενης καμένης αιθάλης για ανίχνευση μερικής αναγέννησης",
 "csf indicates the vehicle mileage just after a successful regeneration": "Χιλιομετρητής αμέσως μετά από επιτυχή αναγέννηση",
 "csf reference distance position of last hot opportunity": "Απόσταση αναφοράς τελευταίας ευκαιρίας αναγέννησης σε υψηλή θερμοκρασία",
 "csf ref distance position of last hot or med opportunity": "Απόσταση αναφοράς τελευταίας ευκαιρίας αναγέννησης σε υψηλή ή μέση θερμοκρασία",
 "csf ref distance position of last hot or med or cold opportunity": "Απόσταση αναφοράς τελευταίας ευκαιρίας αναγέννησης σε υψηλή, μέση ή χαμηλή θερμοκρασία",
 "csf after regeneration reference value of particle fliter distance": "Απόσταση αναφοράς φίλτρου σωματιδίων μετά την αναγέννηση",
 "csf after regeneration reference soot mass": "Μάζα αιθάλης αναφοράς μετά την αναγέννηση",
 "csf average raw soot load speed": "Μέσος ανεπεξέργαστος ρυθμός συσσώρευσης αιθάλης",
 "csf timer offset to count time since last regeneration": "Διόρθωση χρονομέτρου από την τελευταία αναγέννηση",
 "csf useful distance for oil evaporation since last regeneration failure to allow regeneration": "Ωφέλιμη απόσταση εξάτμισης καυσίμου από το λάδι μετά από αποτυχία αναγέννησης",
 "csf counter for the time spent in the regeneration request state initial value stored in eeprom": "Χρόνος σε κατάσταση αιτήματος αναγέννησης · αρχική τιμή EEPROM",
 "csf vehicule distance stored at the maximum regeneration failure to disable regeneration in cold cond": "Χιλιομετρητής στο όριο αποτυχιών για αναστολή αναγέννησης σε χαμηλή θερμοκρασία",
 "csf csf equivalent load": "Ισοδύναμο φορτίο φίλτρου σωματιδίων",
 "csf value of the driven distance when the last particle filter change occurs": "Χιλιομετρητής στην τελευταία αντικατάσταση φίλτρου σωματιδίων",
 "csf total distance driven since last regeneration update at the ecu init": "Απόσταση από την τελευταία αναγέννηση κατά την αρχικοποίηση της ECU",
 "csf intake air temperature computed average value of loading state used for pft threshold adaptation": "Μέση θερμοκρασία εισαγωγής κατά τη φόρτιση φίλτρου για προσαρμογή ορίου PFT",
 "csf maximum oil dilution rate during the calibrated distance": "Μέγιστη αραίωση λαδιού στη βαθμονομημένη απόσταση",
 "memorised difference pressure to apply on the pftrelprs for adaptation": "Αποθηκευμένη διαφορά πίεσης για προσαρμογή PFTRELPRS",
 "position sent to the regulator by the monitoring system during open loop control": "Θέση που αποστέλλει η επιτήρηση στον ρυθμιστή σε ανοικτό βρόχο",
 "current value of the closed thrust position used by the regulation system": "Τρέχουσα θέση κλειστού τέρματος που χρησιμοποιεί ο ρυθμιστής",
 "position error while regulating": "Σφάλμα θέσης κατά τη ρύθμιση",
 "limp home position of the inlet throttle": "Θέση ασφαλούς λειτουργίας πεταλούδας εισαγωγής",
 "raw value of the position in percent of the sensor supply voltage": "Ανεπεξέργαστη θέση ως ποσοστό της τάσης τροφοδοσίας αισθητήρα",
 "position setpoint sent by the monitoring system": "Στόχος θέσης από το σύστημα επιτήρησης",
 "absolute position in percent of the sensor supply voltage": "Απόλυτη θέση ως ποσοστό της τάσης τροφοδοσίας αισθητήρα",
 "value of the emtv position error obd service # case #": "Σφάλμα θέσης EMTV · υπηρεσία OBD #, περίπτωση #",
 "analogic state line value of the smart inlet throttle": "Αναλογικό σήμα κατάστασης ηλεκτρονικής πεταλούδας εισαγωγής",
 "voltage supplied to the sensor egr": "Τάση τροφοδοσίας αισθητήρα EGR",
 "voltage supplied to the sensor": "Τάση τροφοδοσίας αισθητήρα",
 "manifold pressure value from model": "Πίεση πολλαπλής από μοντέλο υπολογισμού",
 "manifold pressure from sensor": "Πίεση πολλαπλής από αισθητήρα",
 "exhaust gas air mass flow for estimation of downstream pressure and temperature models": "Παροχή μάζας καυσαερίων για εκτίμηση πίεσης και θερμοκρασίας κατάντη",
 "raw upstream pft relative pressure": "Ανεπεξέργαστη σχετική πίεση πριν από το PFT",
 "csf vehicle distance memorized at the beginning of autonomy strategy": "Χιλιομετρητής κατά την έναρξη στρατηγικής αυτονομίας φίλτρου",
 "csf useful time for oil evaporation since last regeneration failure to allow regeneration": "Ωφέλιμος χρόνος εξάτμισης καυσίμου από το λάδι μετά από αποτυχία αναγέννησης",
 "csf oil dilution in normal condition": "Αραίωση λαδιού υπό κανονικές συνθήκες",
 "csf # last values of filtered fuel consumption for each failure of regeneration #": "Φιλτραρισμένη κατανάλωση καυσίμου στις # τελευταίες αποτυχίες αναγέννησης · εγγραφή #",
 "csf value of vehicle mileage for check temperature request": "Χιλιομετρητής στο αίτημα ελέγχου θερμοκρασίας",
 "csf value of vehicle mileage during each csf state machine transition": "Χιλιομετρητής σε κάθε αλλαγή κατάστασης φίλτρου σωματιδίων",
 "mass air flow in kg h": "Παροχή μάζας αέρα σε kg/h",
 "catalyst exhaust gas # upstream temperature": "Θερμοκρασία καυσαερίων πριν από τον καταλύτη #",
 "csf vehicule distance stored at the maximum regeneration failure to disable regeneration in hot condition": "Χιλιομετρητής στο όριο αποτυχιών για αναστολή αναγέννησης σε υψηλή θερμοκρασία",
 "csf vehicule distance stored at the maximum regeneration failure to disable regeneration in cold condition": "Χιλιομετρητής στο όριο αποτυχιών για αναστολή αναγέννησης σε χαμηλή θερμοκρασία",
 "csf vehicule distance stored at the maximum regeneration failure to disable regeneration in medium condition": "Χιλιομετρητής στο όριο αποτυχιών για αναστολή αναγέννησης σε μέση θερμοκρασία",
 "csf mass gaz flow in exhaust line": "Παροχή μάζας καυσαερίων στην εξαγωγή",
 "egr position setpoint used by the monitoring system": "Στόχος θέσης EGR που χρησιμοποιεί η επιτήρηση",
 "adaptive air mass flow breakpoints for the compensation vector #": "Σημεία προσαρμογής παροχής μάζας αέρα για το διάνυσμα αντιστάθμισης #",
 "output of the mass air flow regulation block after last saturation": "Έξοδος ρυθμιστή παροχής μάζας αέρα μετά τον τελευταίο κορεσμό",
 "pwm command for inlet throttle": "Εντολή PWM πεταλούδας εισαγωγής",
 "limited output of the vnt regulator i part": "Περιορισμένη έξοδος ολοκληρωτικού όρου ρυθμιστή VNT",
 "output of the fuzzy governor of vnt": "Έξοδος ασαφούς ρυθμιστή VNT",
 "vnt pwm signal before battery voltage correction": "Σήμα PWM της VNT πριν από τη διόρθωση τάσης μπαταρίας",
 "turbocharger open loop pwm signal": "Σήμα PWM υπερσυμπιεστή σε ανοικτό βρόχο",
 "positive deviation diagnostic criteria": "Διαγνωστικό κριτήριο θετικής απόκλισης",
 "negative deviation diagnostic criteria": "Διαγνωστικό κριτήριο αρνητικής απόκλισης",
 "negative exhaust pressure deviation diagnostic criteria": "Διαγνωστικό κριτήριο αρνητικής απόκλισης πίεσης εξαγωγής",
 "exhaust manifold pressure setpoint": "Στόχος πίεσης πολλαπλής εξαγωγής",
 "csf csf upstream relative pressure from sensor": "Σχετική πίεση πριν από το φίλτρο από αισθητήρα",
 "csf particulate differential pressure": "Διαφορική πίεση φίλτρου σωματιδίων",
 "csf total vehicle distance with meter accuracy stored at the ecu initialisation": "Συνολική απόσταση με ακρίβεια μέτρου κατά την αρχικοποίηση ECU",
 "csf mass flow pid correction during regeneration": "Διόρθωση PID παροχής μάζας κατά την αναγέννηση",
 "mass flow global injection corrected during pft regeneration": "Διορθωμένη συνολική παροχή μάζας ψεκασμού κατά την αναγέννηση PFT",
 "csf particulate filter soot mass corrected": "Διορθωμένη μάζα αιθάλης φίλτρου σωματιδίων",
 "csf memory of soot mass at exit of charging state": "Αποθηκευμένη μάζα αιθάλης κατά την έξοδο από την κατάσταση φόρτισης",
 "time offset for msot offset computation for cold start cond corresponding to the last activation": "Χρονική διόρθωση υπολογισμού MSOT για ψυχρή εκκίνηση κατά την τελευταία ενεργοποίηση",
 "csf real fuel mass flow injected into the exhaust line": "Πραγματική παροχή μάζας καυσίμου που ψεκάζεται στην εξαγωγή",
 "csf effective fuel mass flow desired into exhaust line": "Επιθυμητή ωφέλιμη παροχή μάζας καυσίμου στην εξαγωγή",
 "csf distance since last regeneration succes partial or total to allow regeneration": "Απόσταση από την τελευταία μερική ή πλήρη επιτυχή αναγέννηση για άδεια αναγέννησης",
 "value of the driven distance when the last particle filter change occurs": "Χιλιομετρητής στην τελευταία αντικατάσταση φίλτρου σωματιδίων",
 "time since regeneration begin": "Χρόνος από την έναρξη αναγέννησης",
 "time since last regeneration end": "Χρόνος από τη λήξη της τελευταίας αναγέννησης",
 "distance since last regeneration end": "Απόσταση από τη λήξη της τελευταίας αναγέννησης",
 "last # values of vehicle distance between # dpf regenerations #": "Τελευταίες # αποστάσεις μεταξύ # αναγεννήσεων DPF · εγγραφή #",
 "last # values of dpf soot mass when entering regeneration mode #": "Μάζα αιθάλης στην έναρξη των # τελευταίων αναγεννήσεων DPF · εγγραφή #",
 "low pressure emtv low pressure egr valve position setpoint after closing position": "Στόχος θέσης EGR χαμηλής πίεσης μετά το κλείσιμο · EMTV",
 "pwm command for exhaust throttle": "Εντολή PWM πεταλούδας εξαγωγής",
 "percentage of distance spent in urban condition since last oil drain": "Ποσοστό απόστασης σε αστικές συνθήκες από την τελευταία αλλαγή λαδιού",
 "vehicle mileage at the time of the last regeneration start": "Χιλιομετρητής στην έναρξη της τελευταίας αναγέννησης",
 "frozen vehicle distance for malfunctionning particulate filter diagnosis": "Αποθηκευμένη απόσταση για διάγνωση δυσλειτουργίας φίλτρου σωματιδίων",
 "rail pressure": "Πίεση ράγας καυσίμου",
 "rail pressure setpoint": "Στόχος πίεσης ράγας καυσίμου",
 "total fuel quantity": "Συνολική ποσότητα καυσίμου",
 "main injection advance": "Προπορεία κύριου ψεκασμού",
 "main injection quantity": "Ποσότητα κύριου ψεκασμού",
 "pre injection # quantity": "Ποσότητα προέγχυσης #",
 "after injection quantity": "Ποσότητα μετέγχυσης",
 "post injection quantity": "Ποσότητα μεταψεκασμού",
 "late post injection quantity": "Ποσότητα καθυστερημένου μεταψεκασμού",
 "pre injection # desired time": "Επιθυμητός χρόνος προέγχυσης #",
 "after injection desired time": "Επιθυμητός χρόνος μετέγχυσης",
 "post injection angle": "Γωνία μεταψεκασμού",
 "volume flow actuator pwm command": "Εντολή PWM ενεργοποιητή ρύθμισης παροχής",
 "current setpoint for volume flow actuator": "Στόχος ρεύματος ενεργοποιητή ρύθμισης παροχής",
 "volume flow actuator current consumed": "Κατανάλωση ρεύματος ενεργοποιητή ρύθμισης παροχής",
 "rail pressure actuator pwm command": "Εντολή PWM ενεργοποιητή πίεσης ράγας",
 "current setpoint for pressure actuator": "Στόχος ρεύματος ενεργοποιητή πίεσης",
 "rail pressure actuator current consumed": "Κατανάλωση ρεύματος ενεργοποιητή πίεσης ράγας",
 "#th injector pwm command": "Εντολή PWM για το #ο μπεκ",
 "piloted thermostat pwm command": "Εντολή PWM ηλεκτρονικά ελεγχόμενου θερμοστάτη",
 "# first lines of the pre control working matrix stored in eeprom #": "Πρώτες # γραμμές πίνακα προελέγχου στην EEPROM · στοιχείο #",
 "# last lines of the pre control working matrix stored in eeprom #": "Τελευταίες # γραμμές πίνακα προελέγχου στην EEPROM · στοιχείο #",
 "#th injector injection quantity": "Ποσότητα ψεκασμού από το #ο μπεκ",
 "air flaps pwm command": "Εντολή PWM πτερυγίων αέρα",
 "iupr #th part of table of diagnosis egr enabling condtions": "IUPR · #ο τμήμα πίνακα συνθηκών ενεργοποίησης διάγνωσης EGR",
 "iupr #st part of table of diagnosis egr disabling condtions": "IUPR · #ο τμήμα πίνακα συνθηκών απενεργοποίησης διάγνωσης EGR",
 "iupr #nd part of table of diagnosis egr disabling condtions": "IUPR · #ο τμήμα πίνακα συνθηκών απενεργοποίησης διάγνωσης EGR",
 "iupr #rd part of table of diagnosis egr disabling condtions": "IUPR · #ο τμήμα πίνακα συνθηκών απενεργοποίησης διάγνωσης EGR",
 "iupr #th part of table of diagnosis egr disabling condtions": "IUPR · #ο τμήμα πίνακα συνθηκών απενεργοποίησης διάγνωσης EGR",
 "owe number of engine revolutions since the last oil drain": "OWE · Περιστροφές κινητήρα από την τελευταία αλλαγή λαδιού",
 "iupr oxydation catalyst diagnostic average of the highest durations in diagnosis conditions without diagnosis done": "IUPR · Μέση μέγιστη διάρκεια συνθηκών διάγνωσης καταλύτη οξείδωσης χωρίς ολοκλήρωση ελέγχου",
 "calculated load value obd$f#": "Υπολογισμένο φορτίο κινητήρα · OBD $F#",
 "engine coolant temperature obd$f#": "Θερμοκρασία ψυκτικού κινητήρα · OBD $F#",
 "raw boost pressure from sensor obd$f#b": "Ανεπεξέργαστη πίεση υπερπλήρωσης από αισθητήρα · OBD $F#B",
 "engine rpm obd$f#c": "Στροφές κινητήρα · OBD $F#C",
 "vehicle speed sensor obd$f#d": "Αισθητήρας ταχύτητας οχήματος · OBD $F#D",
 "intake air temperature obd$f#f": "Θερμοκρασία αέρα εισαγωγής · OBD $F#F",
 "air flow rate from mass air flow sensor obd$f#": "Παροχή αέρα από αισθητήρα μάζας αέρα · OBD $F#",
 "absolute throttle position obd$f#": "Απόλυτη θέση πεταλούδας · OBD $F#",
 "distance travelled while mil is activated obd$f#": "Απόσταση με αναμμένη λυχνία MIL · OBD $F#",
 "fuel rail pressure obd$f#": "Πίεση ράγας καυσίμου · OBD $F#",
 "distance travelled since diagnostic trouble codes cleared obd$f#": "Απόσταση από τη διαγραφή κωδικών βλάβης · OBD $F#",
 "fuel balancing control cylinder #": "Εξισορρόπηση καυσίμου · κύλινδρος #",
 "mfma adaptation value part # cylinder # cylinder number # in continental sw #": "Προσαρμογή MFMA · τμήμα # · κύλινδρος # (αριθμός # στο λογισμικό Continental) · τιμή #",
 "capa inj nom sys de #": "Ονομαστική χωρητικότητα μπεκ · SYS DE #",
 "vcv values of volume control valve adaptation dependent on volume fuel flow #": "VCV · Προσαρμογή βαλβίδας παροχής ανάλογα με τη ροή καυσίμου · τιμή #",
 "pcv values of volume control valve adaptation dependent on volume fuel flow #": "PCV · Προσαρμογή βαλβίδας παροχής ανάλογα με τη ροή καυσίμου · τιμή #",
 "basic arithmetic average of the period time": "Αριθμητικός μέσος όρος περιόδου",
 "main injection capacitance cylinder #": "Χωρητικότητα κύριου ψεκασμού · κύλινδρος #",
 "measured energy of the main injection cylinder #": "Μετρημένη ενέργεια κύριου ψεκασμού · κύλινδρος #",
 "main injection charge cylinder #": "Ηλεκτρικό φορτίο κύριου ψεκασμού · κύλινδρος #",
 "dcdc converter output voltage for the injection power stage": "Τάση εξόδου μετατροπέα DC/DC για τη βαθμίδα ισχύος ψεκασμού",
 "boost pressure sensor voltage": "Τάση αισθητήρα πίεσης υπερπλήρωσης",
 "intake air temperature voltage": "Τάση αισθητήρα θερμοκρασίας αέρα εισαγωγής",
 "pressure before turbine sensor voltage": "Τάση αισθητήρα πίεσης πριν από την τουρμπίνα",
 "csf downstream temperature sensor voltage": "Τάση αισθητήρα θερμοκρασίας μετά το φίλτρο σωματιδίων",
 "csf upstream temperature sensor voltage": "Τάση αισθητήρα θερμοκρασίας πριν από το φίλτρο σωματιδίων",
 "csf fuel temperature sensor voltage": "Τάση αισθητήρα θερμοκρασίας καυσίμου · CSF",
 "rail pressure sensor voltage": "Τάση αισθητήρα πίεσης ράγας καυσίμου",
 "engine coolant temperature sensor voltage": "Τάση αισθητήρα θερμοκρασίας ψυκτικού κινητήρα",
 "oil temperature sensor voltage engine": "Τάση αισθητήρα θερμοκρασίας λαδιού κινητήρα",
 "temperature before turbine acquisition": "Λήψη θερμοκρασίας πριν από την τουρμπίνα",
 "volume flow actuator pwm command supplier": "Εντολή PWM ενεργοποιητή παροχής · τιμή προμηθευτή",
 "current setpoint for volume flow actuator supplier": "Στόχος ρεύματος ενεργοποιητή παροχής · τιμή προμηθευτή",
 "volume flow actuator current consumed supplier": "Κατανάλωση ρεύματος ενεργοποιητή παροχής · τιμή προμηθευτή",
 "rail pressure actuator pwm command supplier": "Εντολή PWM ενεργοποιητή πίεσης ράγας · τιμή προμηθευτή",
 "rail pressure actuator current consumed supplier": "Κατανάλωση ρεύματος ενεργοποιητή πίεσης ράγας · τιμή προμηθευτή",
 "injector recalage cylinder # #": "Επαναβαθμονόμηση μπεκ · κύλινδρος # · σημείο #",
 "charging time corresponding to the detection of the injector control valve cylinder # #": "Χρόνος φόρτισης κατά την ανίχνευση βαλβίδας ελέγχου μπεκ · κύλινδρος # · σημείο #",
 "mfma adaptation value cylinder # cylinder number # in continental sw #": "Τιμή προσαρμογής MFMA · κύλινδρος # · αριθμός # στο λογισμικό Continental · δείκτης #",
 "# last columns of the pre control working matrix stored in eeprom #": "Τελευταίες # στήλες του πίνακα προελέγχου στην EEPROM · στοιχείο #",
 "# first column of the pre control working matrix stored in eeprom #": "Πρώτες # στήλες του πίνακα προελέγχου στην EEPROM · στοιχείο #",
 "last # accumulated time in rich mixture during s ox regeneration #": "Αθροιστικός χρόνος με πλούσιο μείγμα στις τελευταίες # αναγεννήσεις SOx · δείγμα #",
 "trim that allows to recenter the open loop #*# values #": "Διόρθωση επανακέντρωσης τιμών ανοικτού βρόχου # × # · στοιχείο #",
 "trim that allows to recenter the open loop # #": "Διόρθωση επανακέντρωσης τιμών ανοικτού βρόχου # · στοιχείο #",
 "accumulated time of last # n ox purges #": "Συνολικός χρόνος των τελευταίων # εκκαθαρίσεων NOx · δείγμα #",
 "last # accumulated time spent on spu pr mode during sox regeneration #": "Συνολικός χρόνος σε λειτουργία SPU PR κατά τις τελευταίες # αναγεννήσεις SOx · δείγμα #",
 "last # accumulated time spent on spu lean mode during sox regeneration #": "Συνολικός χρόνος σε λειτουργία φτωχού μείγματος SPU κατά τις τελευταίες # αναγεννήσεις SOx · δείγμα #",
 "last # accumulated time of de s ox #": "Συνολικός χρόνος των τελευταίων # αποθειώσεων · δείγμα #",
 "last # average temperature inside of nsc during de s ox #": "Μέση θερμοκρασία εντός του NSC κατά τις τελευταίες # αποθειώσεις · δείγμα #",
 "last # mileages at the beginning of de s ox #": "Ενδείξεις χιλιομετρητή στην αρχή των τελευταίων # αποθειώσεων · δείγμα #",
 "last # mileages at the ending of de s ox #": "Ενδείξεις χιλιομετρητή στο τέλος των τελευταίων # αποθειώσεων · δείγμα #",
 "latest stored lnt downstream n ox sensor measurement vector #": "Τελευταίες αποθηκευμένες μετρήσεις αισθητήρα NOx μετά την παγίδα LNT · στοιχείο #",
 "variable table for throttle area curve #": "Πίνακας μεταβλητών καμπύλης διατομής πεταλούδας · σημείο #",
 "variable table for throttle area curve # #": "Πίνακας μεταβλητών καμπύλης διατομής πεταλούδας # · σημείο #",
 "energizing time correction of zfc for post injection # of the cylinder #": "Διόρθωση χρόνου ενεργοποίησης ZFC για τον μεταψεκασμό # του κυλίνδρου #",
 "test result of run up test cyl # #": "Αποτέλεσμα δοκιμής ανόδου στροφών · κύλινδρος # · μέτρηση #",
 "correction curve for computing p ctl corrected by atol #": "Καμπύλη διόρθωσης για τον υπολογισμό P_CTL με διόρθωση ATOL · σημείο #",
 "adaptive emtv relative position breakpoints for the compensation vector #": "Σημεία σχετικής θέσης EMTV για την καμπύλη αντιστάθμισης · στοιχείο #",
 "lpev effective area section vector #": "Ενεργός διατομή LPEV · στοιχείο #",
 "desired pi i# injection quantity #": "Επιθυμητή ποσότητα πιλοτικού ψεκασμού # · στοιχείο #",
 "desired po i# injection quantity #": "Επιθυμητή ποσότητα μεταψεκασμού # · στοιχείο #",
 "rail pressure drop mean value reference used for injector control valve adaptation procedure cylinder # #": "Μέση πτώση πίεσης ράγας αναφοράς για την προσαρμογή της βαλβίδας ελέγχου μπεκ · κύλινδρος # · τιμή #",
 "requested pressure for the mdp update for each injector #": "Ζητούμενη πίεση για ενημέρωση MDP · μπεκ #",
 "requested pressure for the mdp update for each injector # #": "Ζητούμενη πίεση για ενημέρωση MDP · μπεκ # · σημείο #",
 "cylinder specific and injection type specific contribution of the pre control to the vcc correction #": "Συμβολή προελέγχου στη διόρθωση VCC ανά κύλινδρο και τύπο ψεκασμού · στοιχείο #",
 "filtered energizing time difference of energizing time calibration for the cyl # at rail pressure calib point of #": "Φιλτραρισμένη διαφορά χρόνου ενεργοποίησης κατά τη βαθμονόμηση · κύλινδρος # · σημείο πίεσης ράγας #",
 "filtered energizing time difference of the energizing time calibration for the cylinder # at a rail pressure calibration point of #": "Φιλτραρισμένη διαφορά χρόνου ενεργοποίησης κατά τη βαθμονόμηση · κύλινδρος # · σημείο πίεσης ράγας #",
 "vcc correction of the energizing time #": "Διόρθωση VCC χρόνου ενεργοποίησης · στοιχείο #",
 "cylinder specific and injection type specific valve closing time only valid measurements #": "Χρόνος κλεισίματος βαλβίδας ανά κύλινδρο και τύπο ψεκασμού · έγκυρη μέτρηση #",
 "cylinder specific and injection type specific energizing time with vcc correction only valid measurements #": "Χρόνος ενεργοποίησης με διόρθωση VCC ανά κύλινδρο και τύπο ψεκασμού · έγκυρη μέτρηση #",
 "cylinder specific and injection type specific rail pressure of the valve closing time measurement only valid measurements #": "Πίεση ράγας κατά τη μέτρηση χρόνου κλεισίματος βαλβίδας ανά κύλινδρο και τύπο ψεκασμού · έγκυρη μέτρηση #",
 "cylinder specific and injection type specific contribution of the inner control loop to the vcc correction #": "Συμβολή εσωτερικού βρόχου ελέγχου στη διόρθωση VCC ανά κύλινδρο και τύπο ψεκασμού · στοιχείο #",
 "inj type specific contribution of the outer control loop to the vcc #": "Συμβολή εξωτερικού βρόχου ελέγχου στο VCC ανά τύπο ψεκασμού · στοιχείο #",
 "$# commanded egr and egr error #": "$# · Εντολή EGR και απόκλιση EGR · πεδίο #",
 "nr of entries in the learned correction curve for the metering unit #": "Αριθμός εγγραφών στην καμπύλη διόρθωσης που έμαθε η μονάδα δοσομέτρησης · στοιχείο #",
 "current correction curve correction values #": "Τιμές διόρθωσης της τρέχουσας καμπύλης · σημείο #",
 "difference between calibrated and adapted camshaft edges #": "Διαφορά βαθμονομημένης και προσαρμοσμένης ακμής σήματος εκκεντροφόρου · σημείο #",
 "csf # last stored oil dilution rates at the end of regeneration for each distance step #": "CSF · Τελευταία # ποσοστά αραίωσης λαδιού στο τέλος αναγέννησης ανά διάστημα απόστασης · στοιχείο #",
 "basic arithmetic average of the period time #": "Αριθμητικός μέσος όρος διάρκειας περιόδου · δείγμα #",
 "injection quantity for each splited part #": "Ποσότητα ψεκασμού για το επιμέρους τμήμα #",
 "mass to be injected on cylinder # on pulse # of injection": "Μάζα καυσίμου προς ψεκασμό στον κύλινδρο # κατά τον παλμό #",
 "energizing time correction of zfc for pilot injection # and each cylinder #": "Διόρθωση χρόνου ενεργοποίησης ZFC για τον πιλοτικό ψεκασμό # · κύλινδρος #",
 "filtered energizing time difference of the energizing time calibration for each cylinder at a rail pressure calibration point of # #": "Φιλτραρισμένη διαφορά χρόνου ενεργοποίησης ανά κύλινδρο κατά τη βαθμονόμηση πίεσης ράγας · σημείο # · τιμή #",
 "resistance level #": "Επίπεδο αντίστασης #",
 "$# boost pressure control #": "$# · Έλεγχος πίεσης υπερπλήρωσης · πεδίο #",
 "measured resistance of injector #": "Μετρούμενη αντίσταση μπεκ #",
 "latest cam position calculated for every cam tooth #": "Τελευταία υπολογισμένη θέση εκκεντροφόρου ανά δόντι · δόντι #",
 "cylinder pressure signal # physical #": "Σήμα πίεσης κυλίνδρου # · φυσική τιμή #",
 "injector balance volume per injection type #": "Όγκος εξισορρόπησης μπεκ ανά τύπο ψεκασμού · στοιχείο #",
 "distance counter when overboost is active and torque in gearbox exceeds nominal limitation on gear #": "Απόσταση με αυξημένη υπερπλήρωση και ροπή κιβωτίου πάνω από το ονομαστικό όριο στη σχέση #",
 "$# o# sensor wide range #": "$# · Αισθητήρας O# ευρείας ζώνης · στοιχείο #",
 "distance remaining before next high engine speed slow learning for zone # for tlz": "Υπολειπόμενη απόσταση μέχρι την επόμενη αργή εκμάθηση σε υψηλές στροφές · ζώνη # για TLZ",
 "current cylinder individual correction quantity integrator outputs in geometrical order for the cylinder #": "Τρέχουσα διόρθωση ποσότητας ανά κύλινδρο · έξοδος ολοκληρωτή για τον κύλινδρο # σε γεωμετρική σειρά",
 "numbers of amper hour discharged": "Εκφορτισμένη χωρητικότητα σε αμπερώρια",
 "owe vehcl km nvt #": "OWE · Χιλιόμετρα οχήματος NVT · δείκτης #",
 "user soc": "Στάθμη φόρτισης χρήστη (SoC)",
 "$# commanded egr": "$# · Εντολή EGR",
 "yerr for egrc pmp #": "Σήμα Yerr για EGRCPmp · κανάλι #",
 "ad# out": "Έξοδος AD#",
 "consomap": "Κατανάλωση · CONSOMAP",
 "consomux": "Κατανάλωση · CONSOMUX",
 "desired quantity for main injection": "Επιθυμητή ποσότητα κύριου ψεκασμού",
 "adaptative correction of the idle engine speed regulator": "Προσαρμοστική διόρθωση ρυθμιστή στροφών ρελαντί",
 "first vector of open loop map for fuel injected mass correction #": "Διάνυσμα 1 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · #",
 "first vector of open loop map for fuel injected mass correction # #": "Διάνυσμα 1 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · # / #",
 "second vector of open loop map for fuel injected mass correction #": "Διάνυσμα 2 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · #",
 "second vector of open loop map for fuel injected mass correction # #": "Διάνυσμα 2 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · # / #",
 "third vector of open loop map for fuel injected mass correction #": "Διάνυσμα 3 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · #",
 "third vector of open loop map for fuel injected mass correction # #": "Διάνυσμα 3 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · # / #",
 "fourth vector of open loop map for fuel injected mass correction #": "Διάνυσμα 4 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · #",
 "fourth vector of open loop map for fuel injected mass correction # #": "Διάνυσμα 4 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · # / #",
 "fifth vector of open loop map for fuel injected mass correction #": "Διάνυσμα 5 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · #",
 "fifth vector of open loop map for fuel injected mass correction # #": "Διάνυσμα 5 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · # / #",
 "sixth vector of open loop map for fuel injected mass correction #": "Διάνυσμα 6 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · #",
 "sixth vector of open loop map for fuel injected mass correction # #": "Διάνυσμα 6 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · # / #",
 "seventh vector of open loop map for fuel injected mass correction #": "Διάνυσμα 7 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · #",
 "seventh vector of open loop map for fuel injected mass correction # #": "Διάνυσμα 7 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · # / #",
 "eighth vector of open loop map for fuel injected mass correction #": "Διάνυσμα 8 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · #",
 "eighth vector of open loop map for fuel injected mass correction # #": "Διάνυσμα 8 χάρτη ανοικτού βρόχου για διόρθωση μάζας ψεκαζόμενου καυσίμου · # / #",
 "power optical capter tp": "Τροφοδοσία οπτικού αισθητήρα",
 "immo nb ignition auto erase apv code tp": "Πλήθος κύκλων ανάφλεξης για αυτόματη διαγραφή κωδικού APV του συστήματος ακινητοποίησης",
 "immo duration anti scanning timer tm tp": "Διάρκεια προστασίας του συστήματος ακινητοποίησης από σάρωση",
 "immo auto erase apv code disable tp": "Απενεργοποίηση αυτόματης διαγραφής κωδικού APV του συστήματος ακινητοποίησης",
 "immo duration sa unlocked time out tm tp": "Χρονικό όριο ξεκλειδώματος SA του συστήματος ακινητοποίησης",
 "immo duration authorization ecm pairing tm tp": "Διάρκεια άδειας σύζευξης συστήματος ακινητοποίησης με ECM",
 "time out inter frames tp": "Χρονικό όριο μεταξύ πλαισίων",
 "time out receive dongle code tp": "Χρονικό όριο λήψης κωδικού ηλεκτρονικού κλειδιού",
 "long press tolerance tp": "Ανοχή παρατεταμένου πατήματος",
 "ses wac trig psd closing filtering tp": "Φιλτράρισμα εντολής κλεισίματος PSD από SES WAC",
 "authent level# tp": "Έλεγχος ταυτότητας επιπέδου #",
 "authent level# tm tp": "Χρόνος ελέγχου ταυτότητας επιπέδου #",
 "max ctrl time authent level# tp": "Μέγιστος χρόνος ελέγχου ταυτότητας επιπέδου #",
 "inc ctrl time authent level# tp": "Βήμα αύξησης χρόνου ελέγχου ταυτότητας επιπέδου #",
 "low failed authent level# tp": "Κατώτερο όριο αποτυχιών ελέγχου ταυτότητας επιπέδου #",
 "max failed authent level# tp": "Μέγιστος αριθμός αποτυχιών ελέγχου ταυτότητας επιπέδου #",
 "data key in driving confirmation tm tp": "Χρόνος επιβεβαίωσης δεδομένων κλειδιού κατά την οδήγηση",
 "doorlock actuators time tp": "Χρόνος λειτουργίας ενεργοποιητών κλειδώματος θυρών",
 "force cdl lock tm tp": "Χρόνος εξαναγκασμένου κεντρικού κλειδώματος",
 "long cdl indicator tm tp": "Μεγάλη διάρκεια ένδειξης κεντρικού κλειδώματος",
 "lws batt voltage thresh tp": "Όριο τάσης μπαταρίας για κλείδωμα εν κινήσει (LWS)",
 "max nb lock requests by lws tp": "Μέγιστος αριθμός αιτημάτων κλειδώματος εν κινήσει",
 "pause time tp": "Διάρκεια παύσης",
 "short cdl indicator tm tp": "Μικρή διάρκεια ένδειξης κεντρικού κλειδώματος",
 "lws speed above thresh tm tp": "Χρόνος πάνω από το όριο ταχύτητας κλειδώματος",
 "superlock tm tp": "Χρόνος διπλού κλειδώματος",
 "tailgate release time tp": "Χρόνος απασφάλισης πόρτας χώρου αποσκευών",
 "max wait batt supply available tm tp": "Μέγιστη αναμονή για διαθεσιμότητα τροφοδοσίας μπαταρίας",
 "door warning speed thresh tp": "Όριο ταχύτητας για την προειδοποίηση πόρτας",
 "anti hijack tm tp": "Χρόνος προστασίας από παραβίαση εν κινήσει",
 "dl disabled after crash tm tp": "Χρόνος απενεργοποίησης κλειδώματος μετά από σύγκρουση",
 "motor synchronization tm tp": "Χρόνος συγχρονισμού μοτέρ",
 "number disable tp": "Αριθμός απενεργοποιήσεων",
 "number enable tp": "Αριθμός ενεργοποιήσεων",
 "time decrement tp": "Βήμα μείωσης χρόνου",
 "glasshatch release time tp": "Χρόνος απασφάλισης πίσω κρυστάλλου",
 "retry childlock tm tp": "Χρόνος επανάληψης παιδικής ασφάλειας",
 "master relay synchro tm tp": "Χρόνος συγχρονισμού κύριου ρελέ",
 "doorlock childlock nlim tp": "Όριο ενεργειών κλειδώματος και παιδικής ασφάλειας",
 "childlock req release time tp": "Χρόνος άρσης αιτήματος παιδικής ασφάλειας",
 "max nb door warning request tp": "Μέγιστος αριθμός αιτημάτων προειδοποίησης πόρτας",
 "change lock w speed tm tp": "Χρόνος αλλαγής ρύθμισης κλειδώματος εν κινήσει",
 "can lsft wakeup delay tp": "Καθυστέρηση αφύπνισης CAN LSFT",
 "dl max airbag wake up tm tp": "Μέγιστος χρόνος αφύπνισης κλειδώματος από τη μονάδα αερόσακων",
 "master door speed thresh tp": "Όριο ταχύτητας για την κύρια πόρτα",
 "lws speed thresh tp": "Όριο ταχύτητας για αυτόματο κλείδωμα",
 "high lws speed thresh tp": "Άνω όριο ταχύτητας για αυτόματο κλείδωμα",
 "open asdm synchronization tm tp": "Χρόνος συγχρονισμού ανοίγματος ASDM",
 "can short press tm tp": "Διάρκεια σύντομου πατήματος μέσω CAN",
 "can long press tm tp": "Διάρκεια παρατεταμένου πατήματος μέσω CAN",
 "can pause tm tp": "Διάρκεια παύσης CAN",
 "can event tm tp": "Διάρκεια συμβάντος CAN",
 "childlock failure tm tp": "Χρόνος ανίχνευσης βλάβης παιδικής ασφάλειας",
 "auto relock timeout cf": "Χρονικό όριο αυτόματου επανακλειδώματος",
 "fuel wac locking delay tm cf": "Καθυστέρηση κλειδώματος θυρίδας καυσίμου WAC",
 "anti hijack cf": "Προστασία από παραβίαση εν κινήσει",
 "child lock cf": "Παιδική ασφάλεια",
 "crash detection cf": "Ανίχνευση σύγκρουσης",
 "glasshatch cf": "Ανοιγόμενο πίσω κρύσταλλο",
 "rke back doors cf": "Τηλεχειρισμός πίσω θυρών",
 "plant lock with speed cf": "Εργοστασιακή ρύθμιση κλειδώματος εν κινήσει",
 "superlock cf": "Διπλό κλείδωμα",
 "car body type e cf": "Τύπος αμαξώματος E",
 "hands free cf": "Λειτουργία ελεύθερων χεριών",
 "ignition on flag up s": "Ένδειξη ενεργοποίησης ανάφλεξης",
 "unlock request flag up s": "Ένδειξη αιτήματος ξεκλειδώματος",
 "assist door locked s": "Κλείδωμα πόρτας συνοδηγού",
 "assist door superlocked s": "Διπλό κλείδωμα πόρτας συνοδηγού",
 "car secure s": "Ασφάλιση οχήματος",
 "customer lock w speed s": "Ρύθμιση χρήστη για κλείδωμα εν κινήσει",
 "driver door locked s": "Κλείδωμα πόρτας οδηγού",
 "driver door superlocked s": "Διπλό κλείδωμα πόρτας οδηγού",
 "glasshatch locked s": "Κλείδωμα πίσω κρυστάλλου",
 "rear left door locked s": "Κλείδωμα πίσω αριστερής πόρτας",
 "rear left door superlocked s": "Διπλό κλείδωμα πίσω αριστερής πόρτας",
 "rear right door locked s": "Κλείδωμα πίσω δεξιάς πόρτας",
 "rear right door superlocked s": "Διπλό κλείδωμα πίσω δεξιάς πόρτας",
 "tailgate locked s": "Κλείδωμα πόρτας χώρου αποσκευών",
 "rear left door childlocked s": "Παιδική ασφάλεια πίσω αριστερής πόρτας",
 "rear right door childlocked s": "Παιδική ασφάλεια πίσω δεξιάς πόρτας",
 "fuel locked s": "Κλείδωμα θυρίδας καυσίμου",
 "customer anti hijack s": "Ρύθμιση προστασίας από παραβίαση εν κινήσει",
 "mode valet activated s": "Ενεργοποίηση λειτουργίας στάθμευσης από τρίτο (Valet)",
 "r child lock on by driver s": "Πίσω παιδική ασφάλεια από τον οδηγό",
 "last doorlock motors action s #": "Τελευταία ενέργεια μοτέρ κλειδώματος θυρών · #",
 "power sliding doors cf": "Ηλεκτρικές συρόμενες πόρτες",
 "child lock switch reverse cf": "Αντιστροφή διακόπτη παιδικής ασφάλειας",
 "btn tailgate opening cf": "Πλήκτρο ανοίγματος χώρου αποσκευών",
 "rke btn tailgate opening cf": "Πλήκτρο τηλεχειρισμού ανοίγματος χώρου αποσκευών",
 "separated tailgate opening cf": "Ανεξάρτητο άνοιγμα χώρου αποσκευών",
 "knob cf": "Περιστροφικός διακόπτης",
 "high lock with speed cf": "Κλείδωμα σε υψηλή ταχύτητα",
 "long press tm cf": "Διάρκεια παρατεταμένου πατήματος",
 "fmh tm tp": "Διάρκεια φωτισμού συνοδείας (FMH)",
 "fmh increment enabled tm tp": "Βήμα αύξησης διάρκειας φωτισμού συνοδείας",
 "fmh max tm tp": "Μέγιστη διάρκεια φωτισμού συνοδείας",
 "sw auto to manual tm tp": "Χρόνος μετάβασης από αυτόματη σε χειροκίνητη λειτουργία",
 "light sensor cf": "Αισθητήρας φωτός",
 "als request fall filter tm tp": "Χρόνος φιλτραρίσματος πτώσης του αιτήματος ALS",
 "remote lighting tm tp": "Διάρκεια τηλεχειριζόμενου φωτισμού",
 "auto light sensitivity tp": "Ευαισθησία αυτόματου φωτισμού",
 "sensor failure filter tm tp": "Χρόνος φιλτραρίσματος βλάβης αισθητήρα",
 "lcs overlap tm tp": "Χρόνος επικάλυψης LCS",
 "csw inhibit after reset tm tp": "Χρόνος αναστολής CSW μετά την επαναφορά",
 "front wiper cf": "Εμπρός υαλοκαθαριστήρας",
 "auto wipe cf": "Αυτόματη σάρωση υαλοκαθαριστήρων",
 "front drop wipe cf": "Πρόσθετη εμπρός σάρωση για σταγόνες",
 "switch hi#lo lo#int cf": "Μετάβαση από υψηλή σε χαμηλή ταχύτητα (HI#LO) και σε διακοπτόμενη σάρωση (LO#INT)",
 "headlamp washer cf": "Σύστημα πλύσης προβολέων",
 "dual wiping motor cf": "Διπλό μοτέρ υαλοκαθαριστήρων",
 "go to service position tm tp": "Χρόνος μετάβασης στη θέση συντήρησης",
 "fixed int tm tp": "Σταθερό διάστημα σάρωσης",
 "past time update tm tp": "Χρόνος ενημέρωσης διαστήματος που παρήλθε",
 "fr wiper prolongation wipes tp": "Πρόσθετες σαρώσεις εμπρός υαλοκαθαριστήρα",
 "washer confirmation tm tp": "Χρόνος επιβεβαίωσης πλύσης",
 "wash wipe delay tm tp": "Καθυστέρηση σάρωσης μετά την πλύση",
 "drop wipe tm tp": "Χρόνος πρόσθετης σάρωσης για σταγόνες",
 "standard int tm tp #": "Τυπικό διάστημα σάρωσης · #",
 "fr wash prolongation max tm tp": "Μέγιστη παράταση εμπρός πλύσης",
 "dual wiping motors failure filter tm tp": "Χρόνος φιλτραρίσματος βλάβης διπλού μοτέρ υαλοκαθαριστήρων",
 "interior lights tm tp": "Διάρκεια εσωτερικού φωτισμού",
 "turn on time": "Χρόνος ενεργοποίησης",
 "turn off time": "Χρόνος απενεργοποίησης",
 "ambiance lights dim tp": "Ρύθμιση έντασης ατμοσφαιρικού φωτισμού",
 "rheostat to ambiance # tp": "Ρύθμιση ροοστάτη για ένταση ατμοσφαιρικού φωτισμού #",
 "int lights pwm max tp": "Μέγιστη τιμή PWM εσωτερικού φωτισμού",
 "int lights pwm min tp": "Ελάχιστη τιμή PWM εσωτερικού φωτισμού",
 "starter status": "Κατάσταση μίζας",
 "front wiper status": "Κατάσταση εμπρός υαλοκαθαριστήρα",
 "front wiper stop position": "Θέση ακινητοποίησης εμπρός υαλοκαθαριστήρα",
 "ac comp clutch status": "Κατάσταση συμπλέκτη συμπιεστή κλιματισμού",
 "ignition supply confirmation": "Επιβεβαίωση τροφοδοσίας ανάφλεξης",
 "weak oil pressure warning": "Προειδοποίηση χαμηλής πίεσης λαδιού",
 "usm refuse to sleep": "Άρνηση μετάβασης της USM σε αναμονή",
 "rear gear engaged": "Επιλογή όπισθεν",
 "neutral contact": "Επαφή νεκράς",
 "cooling fan speed status": "Κατάσταση ταχύτητας ανεμιστήρα ψύξης",
 "instant mechanical power by alt": "Στιγμιαία μηχανική ισχύς εναλλάκτη",
 "ac comp clutch default": "Βλάβη συμπλέκτη συμπιεστή κλιματισμού",
 "ac comp valve current": "Ρεύμα βαλβίδας συμπιεστή κλιματισμού",
 "ac comp valve default": "Βλάβη βαλβίδας συμπιεστή κλιματισμού",
 "battery warning": "Προειδοποίηση μπαταρίας",
 "low battery voltage display": "Ένδειξη χαμηλής τάσης μπαταρίας",
 "bdu opening anticipation": "Πρόβλεψη ανοίγματος BDU",
 "oil pressure switch fault display": "Ένδειξη βλάβης διακόπτη πίεσης λαδιού",
 "mini consumption request": "Αίτημα ελάχιστης κατανάλωσης",
 "ignition control state": "Κατάσταση ελέγχου ανάφλεξης",
 "front defrost engaged": "Ενεργοποίηση αποθάμβωσης παρμπρίζ",
 "neutral switch fault display": "Ένδειξη βλάβης διακόπτη νεκράς",
 "bdu command line failure": "Βλάβη γραμμής εντολής BDU",
 "elec power consumed by aux": "Ηλεκτρική ισχύς βοηθητικών καταναλωτών",
 "soc battery#v": "Στάθμη φόρτισης μπαταρίας # V",
 "stop start state display request": "Αίτημα ένδειξης κατάστασης διακοπής και επανεκκίνησης",
 "stop auto state display request": "Αίτημα ένδειξης κατάστασης αυτόματης διακοπής",
 "battery changed display": "Ένδειξη αντικατάστασης μπαταρίας",
 "start auto authorization": "Έγκριση αυτόματης εκκίνησης",
 "driver seat status": "Κατάσταση καθίσματος οδηγού",
 "idle speed inhibition request": "Αίτημα αναστολής ρελαντί",
 "sharp instant mechanical power by alt": "Αιχμή στιγμιαίας μηχανικής ισχύος εναλλάκτη",
 "li neutral": "Είσοδος νεκράς",
 "li light reverse sw": "Διακόπτης φώτων όπισθεν",
 "o ign at lpg out diag": "Έλεγχος εξόδου ανάφλεξης AT LPG",
 "o ign airbag out diag": "Έλεγχος εξόδου ανάφλεξης αερόσακων",
 "oil pressure sw": "Διακόπτης πίεσης λαδιού",
 "ext motor fan# diag": "Έλεγχος εξωτερικού ανεμιστήρα κινητήρα #",
 "converter diag": "Έλεγχος μετατροπέα",
 "led on off diag": "Έλεγχος ενεργοποίησης και απενεργοποίησης LED",
 "safetyline input": "Είσοδος γραμμής ασφαλείας",
 "button sw on off": "Διακόπτης ενεργοποίησης και απενεργοποίησης",
 "alternator unknown": "Μη αναγνωρισμένος εναλλάκτης",
 "v b floating active status": "Κατάσταση συντηρητικής φόρτισης",
 "v u alt": "Τάση εναλλάκτη",
 "v k alt ramp tm choice": "Επιλογή χρόνου μεταβολής τάσης εναλλάκτη",
 "v u batt": "Τάση μπαταρίας",
 "v tm time at opening mem": "Αποθηκευμένος χρόνος κατά το άνοιγμα",
 "v k jauge vt": "Ένδειξη JaugeVT",
 "v k battery wear counter mem": "Αποθηκευμένος μετρητής φθοράς μπαταρίας",
 "v pct df bss read": "Ποσοστό DF μέσω BSS",
 "v k default number": "Αριθμός βλάβης",
 "v k alt fault type": "Τύπος βλάβης εναλλάκτη",
 "v i alt rotor read": "Ένταση ρεύματος δρομέα εναλλάκτη",
 "v k default status": "Κατάσταση βλάβης",
 "alternator number": "Αριθμός εναλλάκτη",
 "default counter": "Μετρητής βλαβών",
 "v k com bss n ok status": "Κατάσταση σφάλματος επικοινωνίας BSS",
 "c utm batt high voltage max": "Μέγιστη υψηλή τάση μπαταρίας UTM",
 "batt voltage sense high": "Μέτρηση τάσης μπαταρίας · υψηλό τμήμα",
 "batt voltage sense low": "Μέτρηση τάσης μπαταρίας · χαμηλό τμήμα",
 "ac valve adiag high": "Έλεγχος βαλβίδας κλιματισμού · υψηλό τμήμα",
 "ac valve adiag low": "Έλεγχος βαλβίδας κλιματισμού · χαμηλό τμήμα",
 "low beam left adiag high": "Έλεγχος αριστερής μεσαίας σκάλας · υψηλό τμήμα",
 "low beam left adiag low": "Έλεγχος αριστερής μεσαίας σκάλας · χαμηλό τμήμα",
 "low beam right adiag high": "Έλεγχος δεξιάς μεσαίας σκάλας · υψηλό τμήμα",
 "low beam right adiag low": "Έλεγχος δεξιάς μεσαίας σκάλας · χαμηλό τμήμα",
 "auto stop wiper high": "Αυτόματη στάση υαλοκαθαριστήρα · υψηλό τμήμα",
 "auto stop wiper low": "Αυτόματη στάση υαλοκαθαριστήρα · χαμηλό τμήμα",
 "mastervac pressure sense msb": "Μέτρηση πίεσης σερβόφρενου · MSB",
 "mastervac pressure sense lsb": "Μέτρηση πίεσης σερβόφρενου · LSB",
 "dtrl volt reread left msb": "Ανάγνωση τάσης αριστερού φωτός ημέρας · MSB",
 "dtrl volt reread left lsb": "Ανάγνωση τάσης αριστερού φωτός ημέρας · LSB",
 "dtrl volt reread right msb": "Ανάγνωση τάσης δεξιού φωτός ημέρας · MSB",
 "dtrl volt reread right lsb": "Ανάγνωση τάσης δεξιού φωτός ημέρας · LSB",
 "ac clutch adiag high": "Έλεγχος συμπλέκτη κλιματισμού · υψηλό τμήμα",
 "ac clutch adiag low": "Έλεγχος συμπλέκτη κλιματισμού · χαμηλό τμήμα",
 "seat sensor sense msb": "Μέτρηση αισθητήρα καθίσματος · MSB",
 "seat sensor sense lsb": "Μέτρηση αισθητήρα καθίσματος · LSB",
 "batt# voltage sense high": "Μέτρηση τάσης μπαταρίας # · υψηλό τμήμα",
 "batt# voltage sense low": "Μέτρηση τάσης μπαταρίας # · χαμηλό τμήμα",
 "high beam right msb": "Δεξιά μεγάλη σκάλα · MSB",
 "high beam right lsb": "Δεξιά μεγάλη σκάλα · LSB",
 "high beam left msb": "Αριστερή μεγάλη σκάλα · MSB",
 "high beam left lsb": "Αριστερή μεγάλη σκάλα · LSB",
 "int thermal sense msb": "Εσωτερική θερμική μέτρηση · MSB",
 "int thermal sense lsb": "Εσωτερική θερμική μέτρηση · LSB",
 "batt# d sense high": "Σήμα D μπαταρίας # · υψηλό τμήμα",
 "batt# d sense low": "Σήμα D μπαταρίας # · χαμηλό τμήμα",
 "vitesse roue avant gauche": "Ταχύτητα εμπρός αριστερού τροχού",
 "tension batterie": "Τάση μπαταρίας",
 "vitesse roue avant droite": "Ταχύτητα εμπρός δεξιού τροχού",
 "vitesse roue arrière gauche": "Ταχύτητα πίσω αριστερού τροχού",
 "vitesse roue arrière droite": "Ταχύτητα πίσω δεξιού τροχού",
 "pression de freinage": "Πίεση πέδησης",
 "$# diesel aftertreatment status #": "$# · Κατάσταση μετεπεξεργασίας καυσαερίων πετρελαιοκινητήρα · πεδίο #",
 "$# diesel particulate filter dpf bank # #": "$# · Φίλτρο σωματιδίων DPF · σειρά κυλίνδρων # · πεδίο #",
 "distance remaining before next high engine speed slow learning for zone # for hbn": "Υπολειπόμενη απόσταση μέχρι την επόμενη αργή εκμάθηση σε υψηλές στροφές · ζώνη # για HBN",
 "journaling vxx lgth rcpt nav road in case of optimization failure #": "Καταγραφή VXX LGTH RCPT NAV ROAD σε περίπτωση αποτυχίας βελτιστοποίησης · εγγραφή #",
 "$# scr inducement system #": "$# · Σύστημα κλιμακωτής προειδοποίησης και περιορισμού SCR · πεδίο #",
 "$# n ox control driver inducement system status #": "$# · Κατάσταση συστήματος προειδοποίησης και περιορισμού οδηγού για τον έλεγχο NOx · πεδίο #",
 "energizing time correction of zfc for pilot injection # of the cylinder #": "Διόρθωση χρόνου ενεργοποίησης ZFC για τον πιλοτικό ψεκασμό # του κυλίνδρου #",
 "inner combusted quantity for the cylinder #": "Εσωτερική ποσότητα καύσης κυλίνδρου #",
 "angular position stored in eeprom for the active edge nember # camshatf wheel": "Αποθηκευμένη γωνιακή θέση στην EEPROM για την ενεργή ακμή # του τροχού εκκεντροφόρου",
 "cloture advance of split injection for cylinder #": "Προπορεία λήξης διαιρεμένου ψεκασμού στον κύλινδρο #",
 "$# variable geometry turbo positione #": "$# · Θέση στροβιλοσυμπιεστή μεταβλητής γεωμετρίας · πεδίο #",
 "absolute cylinder specific tdc correction value referring to the tdc of the epm?system #": "Απόλυτη διόρθωση άνω νεκρού σημείου ανά κύλινδρο ως προς το σύστημα EPM · στοιχείο #",
 "adapted delay of the cylinder pressure signal #": "Προσαρμοσμένη καθυστέρηση σήματος πίεσης κυλίνδρου #",
 "piezo capacity deviation to a nominal system cylinder #": "Απόκλιση χωρητικότητας πιεζοηλεκτρικού στοιχείου από την ονομαστική τιμή · κύλινδρος #",
 "number of mdp time #": "Αριθμός χρόνων MDP · δείκτης #",
 "injection quantity for each spplited part #": "Ποσότητα ψεκασμού ανά επιμέρους τμήμα #",
 "interface for adaptation of the cylinder specific angle displacement cylinder #": "Διεπαφή προσαρμογής γωνιακής μετατόπισης ανά κύλινδρο · κύλινδρος #",
 "owe oil pot km nvt #": "OWE · Χιλιόμετρα λαδιού POT NVT · δείκτης #",
 "tempo variable indicating the remaining time before authorization of lp egr at the end of particle filter rgn": "Υπολειπόμενος χρόνος μέχρι την έγκριση EGR χαμηλής πίεσης στο τέλος αναγέννησης DPF",
 "iupr average of the area # highest durations in diagnosis conditions without pft diagnosis done": "IUPR · Μέση τιμή μεγαλύτερων διαρκειών σε συνθήκες διάγνωσης στην περιοχή # χωρίς έλεγχο PFT",
 "$# charge air cooler temperature cact #": "$# · Θερμοκρασία ψυγείου αέρα υπερπλήρωσης (CACT) · πεδίο #",
 "$# exhaust gas temerature rgt bank # #": "$# · Θερμοκρασία καυσαερίων RGT · σειρά κυλίνδρων # · πεδίο #",
 "$# diesel particulate filter dpf temperature #": "$# · Θερμοκρασία φίλτρου σωματιδίων DPF · πεδίο #",
 "$# nox sensor output #": "$# · Έξοδος αισθητήρα NOx · πεδίο #",
 "$# scr catalyst nh# storage data #": "$# · Αποθήκευση NH# στον καταλύτη SCR · πεδίο #",
 "$# exhaust gas temperature egt bank # #": "$# · Θερμοκρασία καυσαερίων EGT · σειρά κυλίνδρων # · πεδίο #",
 "$# n ox sensor corrected #": "$# · Διορθωμένη μέτρηση αισθητήρα NOx · πεδίο #",
 "$# n ox sensor $f#a# #": "$# · Αισθητήρας NOx $F#A# · πεδίο #",
 "$# n ox sensor corrected $f#a# #": "$# · Διορθωμένη μέτρηση αισθητήρα NOx $F#A# · πεδίο #",
 "mdp time array #": "Πίνακας χρόνων MDP · στοιχείο #",
 "injection quantity for each splited part # #": "Ποσότητα ψεκασμού ανά επιμέρους τμήμα # · δείκτης #",
 "mdp time array # values #": "Πίνακας χρόνων MDP # · τιμή #",
 "mdp time array last update #": "Τελευταία ενημέρωση πίνακα χρόνων MDP · στοιχείο #",
 "delta speed value used by the cbc# strategies": "Διαφορά ταχύτητας που χρησιμοποιείται από τις στρατηγικές CBC#",
 "adapted group delay cylinder #": "Προσαρμοσμένη καθυστέρηση ομάδας · κύλινδρος #",
 "angular position stored in eeprom for the active edge n°# exhaust camshaft wheel": "Γωνιακή θέση στην EEPROM για την ενεργή ακμή # του τροχού εκκεντροφόρου εξαγωγής",
 "tempo variable indicating the remaining time before authorization of lp egr at the end of particle filter regeneration": "Υπολειπόμενος χρόνος μέχρι την έγκριση EGR χαμηλής πίεσης στο τέλος αναγέννησης DPF",
 "pid# byte ghij n ox control system #": "PID# · Οκτάδες G έως J συστήματος ελέγχου NOx · πεδίο #",
 "zero quantity energizing time of the current cylinder for each rail pressure calibration point #": "Χρόνος ενεργοποίησης μηδενικής ποσότητας στον τρέχοντα κύλινδρο · σημείο βαθμονόμησης πίεσης ράγας #",
 "energerzing time for post injection #": "Χρόνος ενεργοποίησης μεταψεκασμού #",
 "angular position stored in eeprom for the active edge nember # exhaust camshaft wheel": "Γωνιακή θέση στην EEPROM για την ενεργή ακμή # του τροχού εκκεντροφόρου εξαγωγής",
 "absolute position setpoint really given to the rst controller": "Τιμή στόχου απόλυτης θέσης που δόθηκε στον ρυθμιστή RST",
 "$# diesel exhaust fluid sensor #": "$# · Αισθητήρας υγρού επεξεργασίας καυσαερίων (AdBlue) · πεδίο #",
 "voltage of the low pressure egr temperature sensor": "Τάση αισθητήρα θερμοκρασίας EGR χαμηλής πίεσης",
 "injection type specific contribution of the outer control loop to the vcc correction #": "Συμβολή εξωτερικού βρόχου ελέγχου στη διόρθωση VCC ανά τύπο ψεκασμού · στοιχείο #",
 "distance driven since torque meter init": "Απόσταση από την αρχικοποίηση του μετρητή ροπής",
 "pwm value for the sensor heater": "Τιμή PWM θερμαντήρα αισθητήρα",
 "environmental pressure sensor": "Αισθητήρας ατμοσφαιρικής πίεσης",
 "consolidated estimated nh# mass which is crystallized on scr inlet tube": "Συνολική εκτιμώμενη μάζα NH# που κρυσταλλώθηκε στον σωλήνα εισόδου SCR",
 "scr nh# mass stored on scr inlet tube wall": "Μάζα NH# στο τοίχωμα του σωλήνα εισόδου SCR",
 "mass of hardly released hc adsorbed in scr due to change of oxidation state": "Μάζα προσροφημένων υδρογονανθράκων στο SCR με δύσκολη αποδέσμευση λόγω αλλαγής οξειδωτικής κατάστασης",
 "mass of easily released hc adsorbed in scr": "Μάζα προσροφημένων υδρογονανθράκων στο SCR με εύκολη αποδέσμευση",
 "short term fuel trim #": "Βραχυπρόθεσμη διόρθωση καυσίμου #",
 "long term fuel trim #": "Μακροπρόθεσμη διόρθωση καυσίμου #",
 "temperature of lambda sensor": "Θερμοκρασία αισθητήρα λάμδα",
 "maximal under pressure deviation from boost regulation": "Μέγιστη αρνητική απόκλιση πίεσης υπερπλήρωσης από την τιμή ρύθμισης",
 "exhaust gas sensor voltage before turbin signal": "Σήμα τάσης αισθητήρα καυσαερίων πριν από την τουρμπίνα",
 "egr cooler downstream temperature sensor": "Αισθητήρας θερμοκρασίας μετά το ψυγείο EGR",
 "charged air temperature down stream": "Θερμοκρασία αέρα υπερπλήρωσης κατάντη",
 "setpoint value volume flow of rail pressure governing": "Στόχος ογκομετρικής παροχής ρύθμισης πίεσης ράγας",
 "precontrol value for pressure governing by metering unit": "Τιμή προελέγχου πίεσης από τη μονάδα δοσομέτρησης",
 "average temperature inside of nsc": "Μέση θερμοκρασία εντός του καταλύτη NSC",
 "boost pressure pwm command diesel value": "Τιμή εντολής PWM ελέγχου πίεσης υπερπλήρωσης πετρελαιοκινητήρα",
 "engine equilibrium temperature when the vehicle has been parked": "Θερμοκρασία ισορροπίας κινητήρα μετά τη στάθμευση",
 "battery temperature when the vehicle has been parked": "Θερμοκρασία μπαταρίας μετά τη στάθμευση",
 "vehicle speed threshold to authorize automatic stop": "Όριο ταχύτητας οχήματος για έγκριση αυτόματης διακοπής κινητήρα",
 "analog value of the egr valve position potentiometer in the low pressure gas line": "Αναλογική τιμή ποτενσιόμετρου θέσης βαλβίδας EGR χαμηλής πίεσης",
 "pulse width for boost pressure actuator": "Διάρκεια παλμού ενεργοποιητή πίεσης υπερπλήρωσης",
 "sensed value of the ecu temperature": "Μετρούμενη θερμοκρασία ECU",
 "time spent in an overpressure condition": "Διάρκεια υπερπίεσης",
 "idle speed setpoint for lcv's accessories": "Στόχος στροφών ρελαντί για παρελκόμενα ελαφρού επαγγελματικού οχήματος",
 "speed setpoint for fsl function": "Στόχος ταχύτητας λειτουργίας FSL",
 "can uch external temperature": "Εξωτερική θερμοκρασία από τη μονάδα UCH μέσω CAN",
 "ptc air temperature": "Θερμοκρασία αέρα PTC",
 "ecu internal temperature": "Εσωτερική θερμοκρασία ECU",
 "requested idle speed setpoint for lcv s accessories": "Ζητούμενος στόχος ρελαντί για παρελκόμενα ελαφρού επαγγελματικού οχήματος",
 "gas pressure manifold level": "Πίεση αερίου στην πολλαπλή",
 "voltage supplied to the sensor #": "Τάση τροφοδοσίας αισθητήρα #",
 "consolidated braking pressure": "Συνολική πίεση πέδησης",
 "csf downstream temperature sensor voltage #": "Τάση αισθητήρα θερμοκρασίας μετά το φίλτρο σωματιδίων · κανάλι #",
 "estimated internal csf temperature": "Εκτιμώμενη εσωτερική θερμοκρασία φίλτρου σωματιδίων",
 "command of manifold pressure calculated by the torque structure": "Εντολή πίεσης πολλαπλής από τον υπολογισμό ροπής",
 "swirl flap voltage supplied to the sensor": "Τάση τροφοδοσίας αισθητήρα κλαπέτου στροβιλισμού",
 "oil pressure mesured": "Μετρούμενη πίεση λαδιού",
 "mastervac pressure received on can": "Πίεση σερβόφρενου μέσω CAN",
 "gdi fuel rail pressure": "Πίεση ράγας καυσίμου GDI",
 "after sale alternator voltage set point": "Τάση στόχου εναλλάκτη από ρύθμιση συνεργείου",
 "no load battery voltage send by lin network": "Τάση μπαταρίας χωρίς φορτίο μέσω LIN",
 "reference battery voltage send by lin network": "Τάση αναφοράς μπαταρίας μέσω LIN",
 "vcv values of volume control valve adaptation dependent on volume fuel flow and engine speed #": "VCV · Προσαρμογή βαλβίδας παροχής ανάλογα με τη ροή καυσίμου και τις στροφές κινητήρα · τιμή #",
 "swirl flap position setpoint sent to the controller by monitoring": "Στόχος θέσης κλαπέτου στροβιλισμού από το σύστημα επιτήρησης προς τον ρυθμιστή",
 "swirl flap swirl throttle postion setpoint used by the monitoring system": "Στόχος θέσης πεταλούδας στροβιλισμού στο σύστημα επιτήρησης",
 "intake camshaft phaser position bank #": "Θέση μεταβλητού χρονισμού εκκεντροφόρου εισαγωγής · σειρά κυλίνδρων #",
 "catalyst exhaust gas upstream oxygen resistance heater pwm command bank #": "Εντολή PWM αντίστασης θέρμανσης αισθητήρα οξυγόνου πριν από τον καταλύτη · σειρά κυλίνδρων #",
 "catalyst exhaust gas downstream oxygen resistance heater pwm command bank #": "Εντολή PWM αντίστασης θέρμανσης αισθητήρα οξυγόνου μετά τον καταλύτη · σειρά κυλίνδρων #",
 "catalyst exhaust gas upstream proportional oxygen sensor voltage bank #": "Τάση αναλογικού αισθητήρα οξυγόνου πριν από τον καταλύτη · σειρά κυλίνδρων #",
 "catalyst exhaust gas downstream proportional oxygen sensor voltage bank #": "Τάση αναλογικού αισθητήρα οξυγόνου μετά τον καταλύτη · σειρά κυλίνδρων #",
 "hardwaretemperaturevalue": "Θερμοκρασία υλικού",
 "ecuvoltage": "Τάση ECU",
 "uch voltage": "Τάση μονάδας καμπίνας UCH",
 "abs voltage": "Τάση μονάδας ABS",
 "battery current": "Ένταση ρεύματος μπαταρίας",
 "dpf differential pressure": "Διαφορική πίεση φίλτρου σωματιδίων DPF",
 "dpf soot mass": "Μάζα αιθάλης στο φίλτρο σωματιδίων DPF",
 "fuel rail pressure": "Πίεση ράγας καυσίμου",
 "engine oil temperature": "Θερμοκρασία λαδιού κινητήρα",
 "front left wheel speed": "Ταχύτητα εμπρός αριστερού τροχού",
 "front right wheel speed": "Ταχύτητα εμπρός δεξιού τροχού",
 "rear left wheel speed": "Ταχύτητα πίσω αριστερού τροχού",
 "rear right wheel speed": "Ταχύτητα πίσω δεξιού τροχού",
 "battery state of charge": "Στάθμη φόρτισης μπαταρίας",
 "ambient temperature": "Θερμοκρασία περιβάλλοντος",
 "exhaust gas temperature": "Θερμοκρασία καυσαερίων",
 "engine oil pressure": "Πίεση λαδιού κινητήρα",
 "ambient air temperature": "Θερμοκρασία αέρα περιβάλλοντος",
 "ckc phioc cb": "Παράμετρος CKC_PHIOC_CB",
 "customer capitalization nb # for sfd engineering frame #": "Καταγραφή πελάτη αρ. # για τεχνικό πλαίσιο SFD · πεδίο #",
 "sfd vector # #": "Διάνυσμα SFD # · στοιχείο #",
 "security log n# busload value can# n#": "Αρχείο ασφαλείας # · φορτίο διαύλου CAN# · τιμή #",
 "states of the monitoring ecu for can network diagnosis #": "Καταστάσεις μονάδας επιτήρησης για έλεγχο του δικτύου CAN · πεδίο #",
 "sed datarecorder table # #": "Πίνακας καταγραφέα δεδομένων SED # · στοιχείο #",
 "last # s ox mass at the beginning of de s ox #": "Μάζα SOx στην αρχή των τελευταίων # αποθειώσεων · εγγραφή #",
 "last # sox mass at the ending of de s ox #": "Μάζα SOx στο τέλος των τελευταίων # αποθειώσεων · εγγραφή #",
 "cell # voltage wtx cell v #": "Τάση στοιχείου # · WTX Cell V #",
 "crash curve # sensor # cc# s# post trigger data#": "Καμπύλη σύγκρουσης # · αισθητήρας # · CC# S# · δεδομένα μετά την ενεργοποίηση #",
 "last # types of de s ox ending #": "Τρόποι λήξης των τελευταίων # αποθειώσεων · εγγραφή #",
 "last # main driver profiles during de s ox #": "Κυρίαρχα προφίλ οδήγησης στις τελευταίες # αποθειώσεις · εγγραφή #",
 "last # statuses of s ox regeneration request #": "Καταστάσεις των τελευταίων # αιτημάτων αναγέννησης SOx · εγγραφή #",
 "system nameor engine type #": "Ονομασία συστήματος ή τύπος κινητήρα · πεδίο #",
 "cid #h failure cause number# #byte": "CID #h · αριθμός αιτίας βλάβης # · ψηφιολέξη #",
 "balancing switches status wtx bal chg act #": "Κατάσταση διακοπτών εξισορρόπησης · WTX Bal Chg Act #",
 "index of cell in failure wtx cell fail nr #": "Δείκτης ελαττωματικού στοιχείου · WTX Cell Fail Nr #",
 "cell sohp failure table wtx df sohp cell fail nr bit#": "Πίνακας βλαβών στοιχείων SOHP · WTX DF SOHP · δυαδικό ψηφίο #",
 "last # average temperatures inside of nsc during de s ox #": "Μέσες θερμοκρασίες εντός του NSC στις τελευταίες # αποθειώσεις · εγγραφή #",
 "security log n# abolute time n#": "Αρχείο ασφαλείας # · απόλυτος χρόνος #",
 "security log n# violation type n#": "Αρχείο ασφαλείας # · τύπος παραβίασης #",
 "security log n# size identifier n#": "Αρχείο ασφαλείας # · μέγεθος αναγνωριστικού #",
 "security log n# identifier violated frame n#": "Αρχείο ασφαλείας # · αναγνωριστικό παραβιασμένου πλαισίου #",
 "security log n# violated bus n#": "Αρχείο ασφαλείας # · δίαυλος παραβίασης #",
 "security log n# payload dlc n#": "Αρχείο ασφαλείας # · μήκος δεδομένων DLC #",
 "dev map carrier#": "Φορέας χάρτη ανάπτυξης #",
 "external controls denial status flag #": "Ένδειξη απόρριψης εξωτερικών εντολών · πεδίο #",
 "pase key net volumes c# # cf #": "Όγκοι δικτύου κλειδιού PASE C# · # · διαμόρφωση #",
 "ratio iupr classe pool #": "Λόγος IUPR ανά ομάδα κλάσεων · #",
 "last rke histo btn# lng press #": "Τελευταίο παρατεταμένο πάτημα πλήκτρου # τηλεχειριστηρίου · εγγραφή #",
 "last rke histo btn# shrt press #": "Τελευταίο σύντομο πάτημα πλήκτρου # τηλεχειριστηρίου · εγγραφή #",
 "porteur sfd # #": "Φορέας SFD # · πεδίο #",
 "porteur sfd # # porteur sfd # #": "Φορέας SFD # · πεδίο # · φορέας SFD # · πεδίο #",
 "pid $f# #": "Αναγνωριστικό παραμέτρου $F# · πεδίο #",
 "ses trigger #": "Σήμα ενεργοποίησης SES #",
 "ptc relay# cf #": "Ρελέ PTC # · διαμόρφωση #",
 "$# qtas analysis # #": "$# · Ανάλυση QTAS # · τιμή #",
 "c#d u batttempsens hw #": "C#D · Τάση αισθητήρα θερμοκρασίας μπαταρίας HW #",
 "protected state": "Κατάσταση προστασίας",
 "kick down state": "Κατάσταση πλήρους πατήματος γκαζιού (Kickdown)",
 "data bytes # and # of hardware supplier identification": "Οκτάδες δεδομένων # και # αναγνωριστικού προμηθευτή υλικού",
 "coherent airbag crash frame detection": "Ανίχνευση συνεπούς πλαισίου σύγκρουσης από τη μονάδα αερόσακων",
 "coherent airbag crash frame memorization": "Αποθήκευση συνεπούς πλαισίου σύγκρουσης από τη μονάδα αερόσακων",
 "combination of all engine air conditioning compressor inhibitions": "Συνδυασμός όλων των αναστολών του συμπιεστή κλιματισμού από τον κινητήρα",
 "ccsl status": "Κατάσταση ρυθμιστή και περιοριστή ταχύτητας (CCSL)",
 "brake pedal states validity indicator is in the limp home data status": "Ένδειξη εγκυρότητας πεντάλ φρένου σε κατάσταση λειτουργίας ασφαλείας",
 "engine control request for cruise control abnormal deactivation": "Αίτημα μονάδας κινητήρα για έκτακτη απενεργοποίηση ρυθμιστή ταχύτητας",
 "vehicle speed received on the can network not available after a filtering time": "Μη διαθέσιμη ταχύτητα οχήματος μέσω CAN μετά τον χρόνο φιλτραρίσματος",
 "displayed vehicle speed received on the can network not available after a filtering time": "Μη διαθέσιμη ένδειξη ταχύτητας οχήματος μέσω CAN μετά τον χρόνο φιλτραρίσματος",
 "engine control request for speed limiter abnormal deactivation": "Αίτημα μονάδας κινητήρα για έκτακτη απενεργοποίηση περιοριστή ταχύτητας",
 "authorization to connect cruise control and speed limiter options": "Άδεια σύνδεσης λειτουργιών ρυθμιστή και περιοριστή ταχύτητας",
 "state of the ctp cutoff": "Κατάσταση διακοπής CTP",
 "begin stroke clutch pedal switch for cruise control safety": "Διακόπτης αρχής διαδρομής πεντάλ συμπλέκτη για την ασφάλεια του ρυθμιστή ταχύτητας",
 "preheating needed": "Απαίτηση προθέρμανσης",
 "maximal overpressure deviation from boost regulation": "Μέγιστη θετική απόκλιση πίεσης υπερπλήρωσης από την τιμή ρύθμισης",
 "low pressure emtv current value of the 'last closed thrust position' learnt": "EMTV χαμηλής πίεσης · τρέχουσα τιμή τελευταίας εκμάθησης κλειστού τέρματος",
 "low pressure emtv current value of the first closed thrust position learnt": "EMTV χαμηλής πίεσης · τρέχουσα τιμή πρώτης εκμάθησης κλειστού τέρματος",
 "exhaust air flap et throttle postion setpoint used by the monitoring system value": "Κλαπέτο εξαγωγής · τιμή στόχου θέσης πεταλούδας ET στο σύστημα επιτήρησης",
 "fbc quantity": "Ποσότητα FBC",
 "engine rpm": "Στροφές κινητήρα",
 "engine load": "Φορτίο κινητήρα",
 "oil pressure": "Πίεση λαδιού",
 "egr position": "Θέση βαλβίδας EGR",
 "rail pressure target": "Στόχος πίεσης ράγας καυσίμου",
 "actual rail pressure": "Πραγματική πίεση ράγας καυσίμου",
 "target rail pressure": "Στόχος πίεσης ράγας καυσίμου",
 "brake pedal switch": "Διακόπτης πεντάλ φρένου",
 "brake pressure": "Πίεση πέδησης",
 "battery temperature": "Θερμοκρασία μπαταρίας",
 "battery voltage sensor": "Αισθητήρας τάσης μπαταρίας",
 "battery state of health": "Κατάσταση υγείας μπαταρίας",
 "vehicle speed can": "Ταχύτητα οχήματος μέσω CAN",
 "alternator voltage": "Τάση εναλλάκτη",
 "coolant temperature": "Θερμοκρασία ψυκτικού",
 "steering angle": "Γωνία τιμονιού",
 "mass air flow sensor": "Αισθητήρας παροχής μάζας αέρα",
 "supply voltage": "Τάση τροφοδοσίας",
 "accelerator pedal position": "Θέση πεντάλ γκαζιού",
 "yaw rate": "Ρυθμός περιστροφής γύρω από τον κατακόρυφο άξονα",
 "evaporator temperature": "Θερμοκρασία εξατμιστή",
 "sunload sensor": "Αισθητήρας ηλιακής ακτινοβολίας",
 "cabin temperature": "Θερμοκρασία καμπίνας",
 "fuel rail pressure target": "Στόχος πίεσης ράγας καυσίμου",
 "fuel rail pressure actual": "Πραγματική πίεση ράγας καυσίμου",
 "oil temperature": "Θερμοκρασία λαδιού",
 "air flow rate from mass air flow sensor": "Παροχή αέρα από τον αισθητήρα μάζας αέρα",
 "setpoint value of rail pressure governing": "Τιμή στόχου ρύθμισης πίεσης ράγας καυσίμου",
 "ouput of the governor double stage turbocharger": "Έξοδος ρυθμιστή υπερσυμπιεστή δύο σταδίων",
 "soot mass estimated inside dpf": "Εκτιμώμενη μάζα αιθάλης στο DPF",
 "gdi rail pressure setpoint": "GDI · Στόχος πίεσης ράγας καυσίμου",
 "modeled dpf downstream pressure": "Πίεση μετά το DPF βάσει μοντέλου",
 "$# air flow rate from mass air flow sensor obd$f#": "$# · Παροχή αέρα από τον αισθητήρα μάζας αέρα · OBD $F#",
 "$# fuel rail pressure obd$f#": "$# · Πίεση ράγας καυσίμου · OBD $F#",
 "sensed turbo charger speed": "Μετρούμενες στροφές στροβιλοσυμπιεστή",
 "frequency of the variable geometry turbo control": "Συχνότητα ελέγχου στροβιλοσυμπιεστή μεταβλητής γεωμετρίας",
 "turbo pwm signal": "Σήμα PWM στροβιλοσυμπιεστή",
 "rail pressure stored in nvm for calibration test": "Πίεση ράγας αποθηκευμένη στη μη πτητική μνήμη για δοκιμή βαθμονόμησης",
 "et clb p rail set #": "Τιμή στόχου πίεσης ράγας ETClb · στοιχείο #",
 "exhaust gas sensor voltage upstream p flt": "Τάση αισθητήρα καυσαερίων πριν από το φίλτρο σωματιδίων",
 "analog value of the thr valve position potentiometer in the low pressure gas line": "Αναλογική τιμή ποτενσιόμετρου θέσης βαλβίδας THR στη γραμμή χαμηλής πίεσης",
 "engine speed das": "Στροφές κινητήρα (DAS)",
 "pwm output to the egr cooling bypass": "Έξοδος PWM προς την παράκαμψη ψύξης EGR",
 "forced regeneration led command raw": "Εντολή λυχνίας εξαναγκασμένης αναγέννησης · ακατέργαστη τιμή",
 "fuel pressue on low pressure side": "Πίεση καυσίμου στο κύκλωμα χαμηλής πίεσης",
 "pull up switch for downstream egr hp temp sensor raw": "Διακόπτης αντίστασης ανύψωσης τάσης αισθητήρα θερμοκρασίας μετά την EGR υψηλής πίεσης · ακατέργαστη τιμή",
 "pull up switch for egr temperature sensor signal raw": "Διακόπτης αντίστασης ανύψωσης τάσης σήματος αισθητήρα θερμοκρασίας EGR · ακατέργαστη τιμή",
 "sensed egr cooler downstream temperature": "Μετρούμενη θερμοκρασία μετά το ψυγείο EGR",
 "egr hp electric command physical": "Ηλεκτρική εντολή EGR υψηλής πίεσης · φυσική τιμή",
 "egr hp electric command raw": "Ηλεκτρική εντολή EGR υψηλής πίεσης · ακατέργαστη τιμή",
 "renault control value for hp egr valve": "Τιμή ελέγχου Renault για τη βαλβίδα EGR υψηλής πίεσης",
 "renault control value for lp egr valve": "Τιμή ελέγχου Renault για τη βαλβίδα EGR χαμηλής πίεσης",
 "measured sensor voltage at ecu input pin for boost pressure": "Μετρούμενη τάση αισθητήρα πίεσης υπερπλήρωσης στον ακροδέκτη εισόδου της ECU",
 "cruise control speed limitation": "Ρυθμιστής και περιοριστής ταχύτητας",
 "air contionning pressure": "Πίεση κυκλώματος κλιματισμού",
 "vaccum pressure": "Υποπίεση",
 "egr temperature sensor signal": "Σήμα αισθητήρα θερμοκρασίας EGR",
 "wcac water temperature sensor raw": "WCAC · Αισθητήρας θερμοκρασίας νερού · ακατέργαστη τιμή",
 "egr hp position sensor": "Αισθητήρας θέσης EGR υψηλής πίεσης",
 "egr lp position sensor": "Αισθητήρας θέσης EGR χαμηλής πίεσης",
 "wcac water temperature sensor physical": "WCAC · Αισθητήρας θερμοκρασίας νερού · φυσική τιμή",
 "egr lp electric command physical": "Ηλεκτρική εντολή EGR χαμηλής πίεσης · φυσική τιμή",
 "pwm output to the exhaust flap": "Έξοδος PWM προς το κλαπέτο εξαγωγής",
 "egr lp electric command raw": "Ηλεκτρική εντολή EGR χαμηλής πίεσης · ακατέργαστη τιμή",
 "renault command for exhaust flap": "Εντολή Renault για το κλαπέτο εξαγωγής",
 "time spent in open state of pressure relief valve prv ti opn mp through avs": "Χρόνος ανοίγματος βαλβίδας εκτόνωσης πίεσης PRV_tiOpn_mp μέσω AVS",
 "temperature egr": "Θερμοκρασία EGR",
 "raw temprature signal from the egr cooler downstream": "Ακατέργαστο σήμα θερμοκρασίας μετά το ψυγείο EGR",
 "hfm temperature sensor physical": "Αισθητήρας θερμοκρασίας HFM · φυσική τιμή",
 "raw voltage value of egr cooler down stream temperature": "Ακατέργαστη τάση θερμοκρασίας μετά το ψυγείο EGR",
 "calculated coil temperature": "Υπολογισμένη θερμοκρασία πηνίου",
 "emulated fuel temperature without dynamic engine start corrections": "Προσομοιωμένη θερμοκρασία καυσίμου χωρίς δυναμικές διορθώσεις εκκίνησης",
 "emulated fuel temperature including dynamic engine start corrections": "Προσομοιωμένη θερμοκρασία καυσίμου με δυναμικές διορθώσεις εκκίνησης",
 "emulated fuel temperature": "Προσομοιωμένη θερμοκρασία καυσίμου",
 "output signal to actuator for egrc pmp twn": "Σήμα εξόδου προς τον ενεργοποιητή EGRCPmpTwn"
};
// Source phrase(s) | Greek nominative | optional genitive for compounds
const greekPhrases=`engine coolant|ψυκτικό κινητήρα|ψυκτικού κινητήρα
coolant temperature|θερμοκρασία ψυκτικού|θερμοκρασίας ψυκτικού
engine oil|λάδι κινητήρα|λαδιού κινητήρα
oil temperature|θερμοκρασία λαδιού|θερμοκρασίας λαδιού
engine speed;engine rpm;engine revs;regime moteur|στροφές κινητήρα|στροφών κινητήρα
engine torque;couple moteur|ροπή κινητήρα|ροπής κινητήρα
engine load|φορτίο κινητήρα|φορτίου κινητήρα
engine status;engine state;etat moteur|κατάσταση κινητήρα|κατάστασης κινητήρα
engine stop|σβήσιμο κινητήρα|σβησίματος κινητήρα
engine start;engine starting|εκκίνηση κινητήρα|εκκίνησης κινητήρα
engine running|κινητήρας σε λειτουργία
engine off|κινητήρας σβηστός
engine on|κινητήρας σε λειτουργία
engine cranking|περιστροφή κινητήρα από τη μίζα
vehicle speed;veh speed;vitesse vehicule;vitesse véhicule|ταχύτητα οχήματος|ταχύτητας οχήματος
vehicle mileage;vehicle milage;vehicule mileage;vehicle distance;total vehicle distance;vehicule distance|ένδειξη χιλιομετρητή|ένδειξης χιλιομετρητή
vehicle state;vehicle status|κατάσταση οχήματος|κατάστασης οχήματος
air flow;airflow;air flow rate|παροχή αέρα|παροχής αέρα
air mass;masse air|μάζα αέρα|μάζας αέρα
mass air flow;air mass flow;mass airflow;air mass flow rate|παροχή μάζας αέρα|παροχής μάζας αέρα
mass air flow sensor;air flow meter;air flow sensor;maf sensor|αισθητήρας μάζας αέρα (MAF)|αισθητήρα μάζας αέρα (MAF)
intake air;inlet air;admission air|αέρας εισαγωγής|αέρα εισαγωγής
intake air temperature;inlet air temperature|θερμοκρασία αέρα εισαγωγής|θερμοκρασίας αέρα εισαγωγής
air temperature;air temp|θερμοκρασία αέρα|θερμοκρασίας αέρα
intake manifold;inlet manifold|πολλαπλή εισαγωγής|πολλαπλής εισαγωγής
intake manifold pressure;manifold absolute pressure|πίεση πολλαπλής εισαγωγής|πίεσης πολλαπλής εισαγωγής
manifold pressure|πίεση πολλαπλής|πίεσης πολλαπλής
boost pressure;turbo pressure;turbocharging pressure;supercharging pressure|πίεση υπερπλήρωσης|πίεσης υπερπλήρωσης
barometric pressure;atmospheric pressure;ambient pressure;baro pressure|ατμοσφαιρική πίεση|ατμοσφαιρικής πίεσης
throttle valve;inlet throttle;intake throttle;inlet throttle valve;intake throttle valve|πεταλούδα εισαγωγής|πεταλούδας εισαγωγής
exhaust throttle;exhaust throttle valve;exhaust flap|πεταλούδα εξαγωγής|πεταλούδας εξαγωγής
throttle position|θέση πεταλούδας|θέσης πεταλούδας
throttle body|σώμα πεταλούδας|σώματος πεταλούδας
air flap;air flaps|πτερύγια αέρα|πτερυγίων αέρα
exhaust manifold|πολλαπλή εξαγωγής|πολλαπλής εξαγωγής
exhaust gas;exhaust gases;exhaust gaz|καυσαέρια|καυσαερίων
exhaust gas recirculation|ανακυκλοφορία καυσαερίων (EGR)|ανακυκλοφορίας καυσαερίων
exhaust gas temperature;exhaust temperature|θερμοκρασία καυσαερίων|θερμοκρασίας καυσαερίων
exhaust pressure;exhaust gas pressure|πίεση καυσαερίων|πίεσης καυσαερίων
exhaust line;exhaust system|σύστημα εξαγωγής|συστήματος εξαγωγής
egr valve|βαλβίδα EGR|βαλβίδας EGR
egr valve position;egr position|θέση βαλβίδας EGR|θέσης βαλβίδας EGR
egr cooler|ψυγείο EGR|ψυγείου EGR
egr flow|παροχή EGR|παροχής EGR
low pressure;low press|χαμηλή πίεση|χαμηλής πίεσης
high pressure;high press|υψηλή πίεση|υψηλής πίεσης
differential pressure;pressure difference;delta pressure;pressure differential|διαφορική πίεση|διαφορικής πίεσης
pressure drop|πτώση πίεσης|πτώσης πίεσης
fuel rail;common rail|ράγα καυσίμου|ράγας καυσίμου
rail pressure;fuel rail pressure|πίεση ράγας καυσίμου|πίεσης ράγας καυσίμου
fuel level|στάθμη καυσίμου|στάθμης καυσίμου
fuel pressure|πίεση καυσίμου|πίεσης καυσίμου
fuel temperature|θερμοκρασία καυσίμου|θερμοκρασίας καυσίμου
fuel consumption|κατανάλωση καυσίμου|κατανάλωσης καυσίμου
fuel tank|δεξαμενή καυσίμου|δεξαμενής καυσίμου
fuel pump|αντλία καυσίμου|αντλίας καυσίμου
fuel filter|φίλτρο καυσίμου|φίλτρου καυσίμου
fuel injection|ψεκασμός καυσίμου|ψεκασμού καυσίμου
injected fuel mass;fuel injected mass;injected mass|μάζα ψεκαζόμενου καυσίμου|μάζας ψεκαζόμενου καυσίμου
fuel mass flow|παροχή μάζας καυσίμου|παροχής μάζας καυσίμου
mass flow;mass flow rate|παροχή μάζας|παροχής μάζας
volume flow;volume fuel flow|ογκομετρική παροχή|ογκομετρικής παροχής
volume control valve|βαλβίδα ρύθμισης παροχής|βαλβίδας ρύθμισης παροχής
injector control valve|βαλβίδα ελέγχου μπεκ|βαλβίδας ελέγχου μπεκ
main injection|κύριος ψεκασμός|κύριου ψεκασμού
pilot injection|πιλοτικός ψεκασμός|πιλοτικού ψεκασμού
pre injection;preinjection|προέγχυση|προέγχυσης
post injection;postinjection|μεταψεκασμός|μεταψεκασμού
after injection|μετέγχυση|μετέγχυσης
injection advance|προπορεία ψεκασμού|προπορείας ψεκασμού
injection timing|χρονισμός ψεκασμού|χρονισμού ψεκασμού
injection quantity;injected quantity|ποσότητα ψεκασμού|ποσότητας ψεκασμού
injection type|τύπος ψεκασμού|τύπου ψεκασμού
injector recalage;injector adjustment|ρύθμιση μπεκ|ρύθμισης μπεκ
energizing time;energising time|χρόνος διέγερσης|χρόνου διέγερσης
charging time|χρόνος φόρτισης|χρόνου φόρτισης
valve closing time|χρόνος κλεισίματος βαλβίδας|χρόνου κλεισίματος βαλβίδας
closed loop|κλειστός βρόχος|κλειστού βρόχου
open loop|ανοικτός βρόχος|ανοικτού βρόχου
idle speed;idle engine speed|στροφές ρελαντί|στροφών ρελαντί
oil pressure|πίεση λαδιού|πίεσης λαδιού
oil level;niveau huile|στάθμη λαδιού|στάθμης λαδιού
oil wear|φθορά λαδιού|φθοράς λαδιού
oil dilution|αραίωση λαδιού|αραίωσης λαδιού
oil dilution rate|ποσοστό αραίωσης λαδιού|ποσοστού αραίωσης λαδιού
oil drain;oil change|αλλαγή λαδιού|αλλαγής λαδιού
particle filter;particulate filter;diesel particulate filter;particles filter|φίλτρο σωματιδίων|φίλτρου σωματιδίων
soot mass|μάζα αιθάλης|μάζας αιθάλης
soot load|φορτίο αιθάλης|φορτίου αιθάλης
after sales regeneration;service regeneration|αναγέννηση συνεργείου|αναγέννησης συνεργείου
after sales|συνεργείο|συνεργείου
last regeneration|τελευταία αναγέννηση|τελευταίας αναγέννησης
regeneration request|αίτημα αναγέννησης|αιτήματος αναγέννησης
regeneration status;regeneration state|κατάσταση αναγέννησης
de s ox;desox;de sox|αποθείωση|αποθείωσης
s ox|SOx
n ox|NOx
rich mixture|πλούσιο μείγμα|πλούσιου μείγματος
lean mixture|φτωχό μείγμα|φτωχού μείγματος
glow plug;glow plugs;heating glow plugs|προθερμαντήρες|προθερμαντήρων
pressure sensor|αισθητήρας πίεσης|αισθητήρα πίεσης
temperature sensor;temp sensor|αισθητήρας θερμοκρασίας|αισθητήρα θερμοκρασίας
position sensor|αισθητήρας θέσης|αισθητήρα θέσης
speed sensor|αισθητήρας ταχύτητας|αισθητήρα ταχύτητας
wheel speed;wheel speed sensor signal|ταχύτητα τροχού|ταχύτητας τροχού
wheel speed sensor|αισθητήρας ταχύτητας τροχού|αισθητήρα ταχύτητας τροχού
brake pedal|πεντάλ φρένου
accelerator pedal;accel pedal;gas pedal|πεντάλ γκαζιού
clutch pedal|πεντάλ συμπλέκτη
brake switch;brake pedal switch|διακόπτης φρένου|διακόπτη φρένου
brake pressure|πίεση φρένων|πίεσης φρένων
parking brake;hand brake;handbrake|χειρόφρενο|χειρόφρενου
steering wheel|τιμόνι|τιμονιού
steering angle;steering wheel angle|γωνία τιμονιού|γωνίας τιμονιού
steering angle sensor;steering wheel angle sensor|αισθητήρας γωνίας τιμονιού|αισθητήρα γωνίας τιμονιού
steering column|κολόνα τιμονιού|κολόνας τιμονιού
power steering|υποβοήθηση τιμονιού|υποβοήθησης τιμονιού
yaw rate|ρυθμός περιστροφής περί τον κατακόρυφο άξονα|ρυθμού περιστροφής περί τον κατακόρυφο άξονα
lateral acceleration|πλευρική επιτάχυνση|πλευρικής επιτάχυνσης
longitudinal acceleration|διαμήκης επιτάχυνση|διαμήκους επιτάχυνσης
front left;left front;front lh;avant gauche|εμπρός αριστερά
rear left;left rear;rear lh;arriere gauche;arrière gauche|πίσω αριστερά
front right;right front;front rh;avant droit;avant droite|εμπρός δεξιά
rear right;right rear;rear rh;arriere droit;arriere droite;arrière droit;arrière droite|πίσω δεξιά
input shaft|πρωτεύων άξονας|πρωτεύοντος άξονα
output shaft|δευτερεύων άξονας|δευτερεύοντος άξονα
input shaft speed|στροφές πρωτεύοντος άξονα
output shaft speed|στροφές δευτερεύοντος άξονα
gear box|κιβώτιο ταχυτήτων|κιβωτίου ταχυτήτων
reverse gear;rear gear|όπισθεν
drive shaft|άξονας μετάδοσης|άξονα μετάδοσης
clutch travel;clutchtravel|διαδρομή συμπλέκτη|διαδρομής συμπλέκτη
gear ratio|σχέση μετάδοσης|σχέσης μετάδοσης
speed limiter|περιοριστής ταχύτητας|περιοριστή ταχύτητας
cruise control|αυτόματος ρυθμιστής ταχύτητας|αυτόματου ρυθμιστή ταχύτητας
duty cycle|κύκλος λειτουργίας|κύκλου λειτουργίας
battery voltage;batt voltage;bat voltage;tension batterie|τάση μπαταρίας|τάσης μπαταρίας
battery temperature;battery temp|θερμοκρασία μπαταρίας|θερμοκρασίας μπαταρίας
battery current|ρεύμα μπαταρίας|ρεύματος μπαταρίας
supply voltage;voltage supply;power supply voltage|τάση τροφοδοσίας|τάσης τροφοδοσίας
power supply|τροφοδοσία|τροφοδοσίας
state of charge|κατάσταση φόρτισης|κατάστασης φόρτισης
state of health|κατάσταση υγείας μπαταρίας
alternator load|φορτίο εναλλάκτη|φορτίου εναλλάκτη
outside temperature;external temp;external temperature;ambient temperature;outside temp;temperature exterieure|εξωτερική θερμοκρασία|εξωτερικής θερμοκρασίας
interior temperature;cabin temp;cabin temperature;inside temperature|θερμοκρασία καμπίνας|θερμοκρασίας καμπίνας
air conditioning;air condition;airconditioning|κλιματισμός|κλιματισμού
air bag|αερόσακος|αερόσακου
seat belt;safety belt;seatbelt|ζώνη ασφαλείας|ζώνης ασφαλείας
back door;backdoor;tail gate;tailgate|πόρτα χώρου αποσκευών|πόρτας χώρου αποσκευών
door lock;doorlock|κλειδαριά πόρτας|κλειδαριάς πόρτας
driver door|πόρτα οδηγού|πόρτας οδηγού
assist door;passenger door|πόρτα συνοδηγού|πόρτας συνοδηγού
driver seat|κάθισμα οδηγού|καθίσματος οδηγού
passenger seat|κάθισμα συνοδηγού|καθίσματος συνοδηγού
rear window|πίσω τζάμι|πίσω τζαμιού
low beam;dipped beam|μεσαία σκάλα φώτων
high beam;main beam|μεγάλη σκάλα φώτων
brake light;stop light|φως φρένων
fog light;fog lamp|φως ομίχλης
parking light;side light|φως θέσης
wake up;wakeup|αφύπνιση|αφύπνισης
push button;push buttons|πλήκτρο|πλήκτρου
hardware number|αριθμός υλικού
software number|αριθμός λογισμικού
edition number|αριθμός έκδοσης
basic part list|βασικός κατάλογος εξαρτημάτων
approval number|αριθμός έγκρισης
manufacturer identification code|κωδικός αναγνώρισης κατασκευαστή
diagnostic identification code|κωδικός διαγνωστικής ταυτοποίησης
diagnostic version|έκδοση διαγνωστικού
identification code|κωδικός αναγνώρισης
part number|κωδικός ανταλλακτικού
data recorder;datarecorder|καταγραφικό δεδομένων|καταγραφικού δεδομένων
can network|δίκτυο CAN|δικτύου CAN
security log|αρχείο ασφαλείας
absolute time;absolutetime|απόλυτος χρόνος
distance totalizer|συνολική απόσταση
number of;nb of|πλήθος
time since|χρόνος από
distance since|απόσταση από
at the beginning of|στην αρχή
at the end of;at the ending of|στο τέλος
at the time of|τη στιγμή
start of|έναρξη
end of|τέλος
during the;during|κατά τη διάρκεια
before the;before|πριν από
after the;after|μετά από
since the last|από την τελευταία
since last|από την τελευταία
in progress;in process|σε εξέλιξη
not active|ανενεργό
not activated|χωρίς ενεργοποίηση
not available;non disponible|μη διαθέσιμο
not applicable;not used|δεν χρησιμοποιείται
not supported|δεν υποστηρίζεται
not detected|δεν ανιχνεύθηκε
not valid;data not valid|μη έγκυρο
not present;absent|απουσία
not pressed|δεν έχει πατηθεί
not allowed;not authorized|δεν επιτρέπεται
no signal|χωρίς σήμα
no error;no fault;no failure|χωρίς βλάβη
not configured|χωρίς διαμόρφωση
not learned|δεν έχει γίνει εκμάθηση
short circuit|βραχυκύκλωμα
open circuit|ανοικτό κύκλωμα
short to ground|βραχυκύκλωμα προς γείωση
short to battery|βραχυκύκλωμα προς την μπαταρία
stand by;standby|αναμονή
stop start;start stop|διακοπή και επανεκκίνηση (Stop & Start)
full load|πλήρες φορτίο|πλήρους φορτίου
pre control|προέλεγχος|προελέγχου
working matrix|πίνακας λειτουργίας|πίνακα λειτουργίας
correction factor|συντελεστής διόρθωσης
reference value|τιμή αναφοράς
target value|τιμή στόχου
raw value|ανεπεξέργαστη τιμή
default value|προεπιλεγμένη τιμή
measured value|μετρημένη τιμή
actual value|πραγματική τιμή
current value|τρέχουσα τιμή
last value|τελευταία τιμή
current setpoint|στόχος ρεύματος
current consumption|κατανάλωση ρεύματος
first learning|πρώτη εκμάθηση
last learning|τελευταία εκμάθηση
absolute pressure|απόλυτη πίεση
relative pressure|σχετική πίεση
relative position|σχετική θέση
absolute position|απόλυτη θέση
motor speed|στροφές ηλεκτροκινητήρα
running time|χρόνος λειτουργίας
operating time|χρόνος λειτουργίας
engine operating time|χρόνος λειτουργίας κινητήρα
external controls|εξωτερικές εντολές
short press;shrt press|σύντομο πάτημα
long press;lng press|παρατεταμένο πάτημα
engine;moteur|κινητήρας|κινητήρα
vehicle;vehicule;véhicule;veh|όχημα|οχήματος
motor|ηλεκτροκινητήρας|ηλεκτροκινητήρα
rpm|στροφές|στροφών
speed;vitesse;spd|ταχύτητα|ταχύτητας
torque;couple|ροπή|ροπής
power;puissance;pwr|ισχύς|ισχύος
voltage;volt;tension|τάση|τάσης
current;courant|ρεύμα|ρεύματος
supply;alimentation|τροφοδοσία|τροφοδοσίας
battery;batt;bat;batterie|μπαταρία|μπαταρίας
charge;charging;chg|φόρτιση|φόρτισης
discharge;discharging|εκφόρτιση|εκφόρτισης
alternator;alternateur|εναλλάκτης|εναλλάκτη
starter;demarreur;démarreur|μίζα|μίζας
ignition;ign|ανάφλεξη|ανάφλεξης
cranking|περιστροφή από τη μίζα
resistance;résistance|αντίσταση|αντίστασης
impedance|εμπέδηση|εμπέδησης
capacitor|πυκνωτής|πυκνωτή
capacitance;capacity|χωρητικότητα|χωρητικότητας
cell;cells|στοιχείο|στοιχείου
charger|φορτιστής|φορτιστή
converter|μετατροπέας|μετατροπέα
inverter|αντιστροφέας|αντιστροφέα
generator|γεννήτρια|γεννήτριας
consumption|κατανάλωση|κατανάλωσης
energy|ενέργεια|ενέργειας
electrical;electric;elec|ηλεκτρικό κύκλωμα|ηλεκτρικού κυκλώματος
pressure;pression;pressur;prs|πίεση|πίεσης
temperature;temp;température|θερμοκρασία|θερμοκρασίας
level;niveau;lvl|στάθμη|στάθμης
quantity;qty|ποσότητα|ποσότητας
volume|όγκος|όγκου
flow;debit;débit|παροχή|παροχής
air|αέρας|αέρα
ambient|περιβάλλον|περιβάλλοντος
intake;inlet;admission|εισαγωγή|εισαγωγής
exhaust;echappement;échappement|εξαγωγή|εξαγωγής
manifold|πολλαπλή|πολλαπλής
boost;supercharging|υπερπλήρωση|υπερπλήρωσης
overboost|υπερβολική πίεση υπερπλήρωσης
turbocharger;turbo|υπερσυμπιεστής|υπερσυμπιεστή
turbine|τουρμπίνα|τουρμπίνας
compressor;compresseur|συμπιεστής|συμπιεστή
throttle|πεταλούδα|πεταλούδας
flap;flaps;volet|κλαπέτο|κλαπέτου
valve;vanne;electrovalve;solenoid|βαλβίδα|βαλβίδας
wastegate|βαλβίδα εκτόνωσης υπερσυμπιεστή|βαλβίδας εκτόνωσης υπερσυμπιεστή
swirl|στροβιλισμός|στροβιλισμού
bypass|παράκαμψη|παράκαμψης
idle;ralenti|ρελαντί
injector;injectors;injecteur|μπεκ
injection;inj|ψεκασμός|ψεκασμού
injected|ψεκαζόμενη ποσότητα
pilot|πιλοτικός
fuel;carburant|καύσιμο|καυσίμου
rail|ράγα καυσίμου|ράγας καυσίμου
diesel|πετρέλαιο|πετρελαίου
gasoline;petrol;essence|βενζίνη|βενζίνης
tank;reservoir;réservoir|δεξαμενή|δεξαμενής
combustion|καύση|καύσης
reagent|αντιδραστήριο|αντιδραστηρίου
urea|ουρία|ουρίας
dosing;metering|δοσομέτρηση|δοσομέτρησης
particulate;particle;particles|σωματίδια|σωματιδίων
filter;filtre|φίλτρο|φίλτρου
soot|αιθάλη|αιθάλης
ash|τέφρα|τέφρας
regeneration;regen;rgn;régénération|αναγέννηση|αναγέννησης
regenerations|αναγεννήσεις|αναγεννήσεων
purge;purges|εκκαθάριση|εκκαθάρισης
catalyst;catalytic converter;catalyseur|καταλύτης|καταλύτη
trap|παγίδα|παγίδας
oxygen|οξυγόνο|οξυγόνου
oxygen sensor|αισθητήρας οξυγόνου|αισθητήρα οξυγόνου
concentration|συγκέντρωση|συγκέντρωσης
mixture|μείγμα|μείγματος
lean|φτωχό
rich|πλούσιο
combusted|καμένη ποσότητα
water;eau|νερό|νερού
coolant|ψυκτικό υγρό|ψυκτικού υγρού
cooler;radiator|ψυγείο|ψυγείου
cooling|ψύξη|ψύξης
heating;chauffage|θέρμανση|θέρμανσης
heater|θερμαντήρας|θερμαντήρα
evaporator|εξατμιστής|εξατμιστή
evaporation|εξάτμιση|εξάτμισης
fan;ventilateur|ανεμιστήρας|ανεμιστήρα
blower|ανεμιστήρας καμπίνας|ανεμιστήρα καμπίνας
freon;refrigerant|ψυκτικό μέσο|ψυκτικού μέσου
pump;pompe|αντλία|αντλίας
thermostat|θερμοστάτης|θερμοστάτη
oil;huile|λάδι|λαδιού
wear|φθορά|φθοράς
dilution|αραίωση|αραίωσης
drain|αποστράγγιση|αποστράγγισης
cylinder;cyl;cylindre|κύλινδρος|κυλίνδρου
cylinders|κύλινδροι|κυλίνδρων
camshaft;cam|εκκεντροφόρος|εκκεντροφόρου
crankshaft;crank|στροφαλοφόρος|στροφαλοφόρου
synch;sync;synchronization;synchronisation|συγχρονισμός|συγχρονισμού
timing|χρονισμός|χρονισμού
advance|προπορεία|προπορείας
retard|καθυστέρηση|καθυστέρησης
bank|σειρά κυλίνδρων
ratio;rapport|λόγος|λόγου
load;loading|φορτίο|φορτίου
mass;masse|μάζα|μάζας
position;pos|θέση|θέσης
angle|γωνία|γωνίας
angular|γωνιακό
travel;course|διαδρομή|διαδρομής
speed limit|όριο ταχύτητας
gearbox;transmission;boite;boîte|κιβώτιο ταχυτήτων|κιβωτίου ταχυτήτων
clutch;embrayage|συμπλέκτης|συμπλέκτη
gear|σχέση μετάδοσης|σχέσης μετάδοσης
shift;shifting|αλλαγή σχέσης|αλλαγής σχέσης
shiftdrum;shift drum|τύμπανο επιλογής σχέσεων|τυμπάνου επιλογής σχέσεων
shaft|άξονας|άξονα
axle;train|άξονας|άξονα
lever|μοχλός|μοχλού
neutral|νεκρά
reverse|όπισθεν
engaged|σε εμπλοκή
disengaged|αποσυμπλεγμένο
selector|επιλογέας|επιλογέα
brake;frein|φρένο|φρένου
braking;freinage|πέδηση|πέδησης
parking|στάθμευση|στάθμευσης
pedal;pedale;pédale|πεντάλ
accelerator|γκάζι|γκαζιού
acceleration;accel|επιτάχυνση|επιτάχυνσης
deceleration|επιβράδυνση|επιβράδυνσης
steering;direction assistée|σύστημα διεύθυνσης|συστήματος διεύθυνσης
wheel;roue|τροχός|τροχού
wheels;roues|τροχοί|τροχών
tyre;tire;pneu|ελαστικό|ελαστικού
suspension|ανάρτηση|ανάρτησης
driveline|σύστημα μετάδοσης|συστήματος μετάδοσης
driving;drive|οδήγηση|οδήγησης
driver;conducteur|οδηγός|οδηγού
passenger;passager|συνοδηγός|συνοδηγού
seat;siege;siège|κάθισμα|καθίσματος
belt|ζώνη|ζώνης
airbag|αερόσακος|αερόσακου
crash;collision|σύγκρουση|σύγκρουσης
restraint|συγκράτηση|συγκράτησης
safety|ασφάλεια|ασφάλειας
alarm;alarme|συναγερμός|συναγερμού
door;porte|πόρτα|πόρτας
doors;portes|πόρτες|θυρών
trunk;coffre|χώρος αποσκευών|χώρου αποσκευών
cargo|φορτίο|φορτίου
hood;bonnet;capot|καπό
window;vitre|παράθυρο|παραθύρου
windscreen;windshield|παρμπρίζ
roof;toit|οροφή|οροφής
sunroof|ηλιοροφή|ηλιοροφής
mirror;retroviseur;rétroviseur|καθρέφτης|καθρέφτη
wiper;wipers|υαλοκαθαριστήρας|υαλοκαθαριστήρα
washer|πλυστικό σύστημα|πλυστικού συστήματος
defroster;defrost|αποθάμβωση|αποθάμβωσης
rain;pluie|βροχή|βροχής
light;lamp;feu;lights;lighting;eclairage;éclairage|φωτισμός|φωτισμού
beam|δέσμη φωτός|δέσμης φωτός
headlamp;headlight;headlights|προβολέας|προβολέα
indicator|ένδειξη|ένδειξης
day|ημέρα|ημέρας
night|νύχτα|νύχτας
color;colour;couleur|χρώμα|χρώματος
brightness;intensity|φωτεινότητα|φωτεινότητας
cabin;habitacle|καμπίνα|καμπίνας
key;cle;clé|κλειδί|κλειδιού
keyfob|τηλεχειριστήριο κλειδιού
card;carte|κάρτα|κάρτας
lock;locking;verrouillage|κλείδωμα|κλειδώματος
unlock;unlocking;deverrouillage;déverrouillage|ξεκλείδωμα|ξεκλειδώματος
relock|επανακλείδωμα
superlock|διπλό κλείδωμα
superunlock;unsuperlock|ακύρωση διπλού κλειδώματος
childlock|παιδική ασφάλεια
immo;immobilizer;immobiliser|σύστημα ακινητοποίησης|συστήματος ακινητοποίησης
handsfree;handfree;hands free|ανοικτή ακρόαση
antenna;antenne|κεραία|κεραίας
radio|ραδιόφωνο|ραδιοφώνου
navigation|πλοήγηση|πλοήγησης
display;screen;affichage|οθόνη|οθόνης
displayed|εμφανιζόμενη ένδειξη
keyboard|πληκτρολόγιο|πληκτρολογίου
button;btn;bouton|πλήκτρο|πλήκτρου
buttons|πλήκτρα|πλήκτρων
knob;molette|περιστροφικός διακόπτης|περιστροφικού διακόπτη
switch;contacteur;contactor|διακόπτης|διακόπτη
switches|διακόπτες|διακοπτών
relay;relais|ρελέ
fuse;fusible|ασφάλεια|ασφάλειας
signal;signale|σήμα|σήματος
sensor;capteur|αισθητήρας|αισθητήρα
sensors;capteurs|αισθητήρες|αισθητήρων
actuator;actionneur|ενεργοποιητής|ενεργοποιητή
limiter|περιοριστής|περιοριστή
controller;regulator;governor|ρυθμιστής|ρυθμιστή
control;controle;contrôle;ctl|έλεγχος|ελέγχου
command;commande;cmd|εντολή|εντολής
request;req;demande|αίτημα|αιτήματος
response|απόκριση|απόκρισης
target;setpoint;set point;consigne|τιμή στόχου|τιμής στόχου
feedback|ανάδραση|ανάδρασης
regulation;régulation|ρύθμιση|ρύθμισης
adjustment;setting;reglage;réglage|ρύθμιση|ρύθμισης
activation|ενεργοποίηση|ενεργοποίησης
deactivation|απενεργοποίηση|απενεργοποίησης
inhibition;inhibit|αναστολή|αναστολής
authorization;autorisation|έγκριση|έγκρισης
protection|προστασία|προστασίας
balancing;balance|εξισορρόπηση|εξισορρόπησης
correction;trim|διόρθωση|διόρθωσης
compensation|αντιστάθμιση|αντιστάθμισης
offset|μετατόπιση|μετατόπισης
calibration;calib|βαθμονόμηση|βαθμονόμησης
learning;apprentissage|εκμάθηση|εκμάθησης
adaptation|προσαρμογή|προσαρμογής
recalage|επαναρύθμιση|επαναρύθμισης
threshold;seuil;thr|όριο|ορίου
limit|περιορισμός|περιορισμού
range|εύρος|εύρους
reference;ref|αναφορά|αναφοράς
monitor;monitoring;surveillance|επιτήρηση|επιτήρησης
measurement;measure;mesure|μέτρηση|μέτρησης
measurements|μετρήσεις|μετρήσεων
detection|ανίχνευση|ανίχνευσης
diagnosis;diagnostic;diag|διάγνωση|διάγνωσης
test;check;verification|έλεγχος|ελέγχου
result|αποτέλεσμα|αποτελέσματος
difference;delta|διαφορά|διαφοράς
deviation|απόκλιση|απόκλισης
error;erreur|σφάλμα|σφάλματος
fault;failure;défaut;defaut;malfunction|βλάβη|βλάβης
failures;faults|βλάβες|βλαβών
cause;reason|αιτία|αιτίας
causes;reasons|αιτίες|αιτιών
status;state;etat;état;stat|κατάσταση|κατάστασης
states;statuses|καταστάσεις|καταστάσεων
condition;conditions;cond;condtions|συνθήκες|συνθηκών
transition|μετάβαση|μετάβασης
mode|λειτουργία|λειτουργίας
operation;function;fonction|λειτουργία|λειτουργίας
system;systeme;système|σύστημα|συστήματος
unit;unite;unité|μονάδα|μονάδας
module|μονάδα|μονάδας
component|εξάρτημα|εξαρτήματος
circuit|κύκλωμα|κυκλώματος
line|γραμμή|γραμμής
lines|γραμμές|γραμμών
input;entree;entrée|είσοδος|εισόδου
output;sortie|έξοδος|εξόδου
outputs|έξοδοι|εξόδων
value;valeur;val|τιμή|τιμής
values;valeurs|τιμές|τιμών
number;nb;nr;numero;numéro;num|αριθμός|αριθμού
counter;compteur|μετρητής|μετρητή
count|πλήθος|πλήθους
distance|απόσταση|απόστασης
mileage;milage;kilometrage;kilométrage|χιλιομετρική ένδειξη|χιλιομετρικής ένδειξης
kilometer;kilometers|χιλιόμετρα|χιλιομέτρων
mileages|ενδείξεις χιλιομετρητή
time;temps|χρόνος|χρόνου
duration;durée;duree|διάρκεια|διάρκειας
period|περίοδος|περιόδου
interval|διάστημα|διαστήματος
delay|καθυστέρηση|καθυστέρησης
timer|χρονόμετρο|χρονομέτρου
timeout|λήξη χρονικού ορίου
frequency|συχνότητα|συχνότητας
cycle|κύκλος|κύκλου
phase|φάση|φάσης
rate|ρυθμός|ρυθμού
percentage;percent|ποσοστό|ποσοστού
average;mean|μέση τιμή|μέσης τιμής
maximum;max|μέγιστη τιμή|μέγιστης τιμής
minimum;min|ελάχιστη τιμή|ελάχιστης τιμής
sum;total|σύνολο|συνόλου
step|βήμα|βήματος
point|σημείο|σημείου
table;tab|πίνακας|πίνακα
map|χάρτης|χάρτη
vector|διάνυσμα|διανύσματος
curve|καμπύλη|καμπύλης
column|στήλη|στήλης
columns|στήλες|στηλών
axis|άξονας|άξονα
direction;sens|κατεύθυνση|κατεύθυνσης
zone;area|ζώνη|ζώνης
side|πλευρά|πλευράς
parameter;param|παράμετρος|παραμέτρου
parameters|παράμετροι|παραμέτρων
event|συμβάν|συμβάντος
code|κωδικός|κωδικού
codes|κωδικοί|κωδικών
flag|ένδειξη|ένδειξης
conditioner|κλιματιστικό
indicator lamp|ενδεικτική λυχνία
security|ασφάλεια|ασφάλειας
bus|δίαυλος|διαύλου
busload|φόρτος διαύλου
frame;trame|πλαίσιο|πλαισίου
network;reseau;réseau|δίκτυο|δικτύου
data;donnees;données|δεδομένα|δεδομένων
identification|ταυτοποίηση|ταυτοποίησης
identifier|αναγνωριστικό|αναγνωριστικού
edition;version|έκδοση|έκδοσης
software|λογισμικό|λογισμικού
hardware|υλικό|υλικού
supplier|προμηθευτής|προμηθευτή
manufacturer|κατασκευαστής|κατασκευαστή
reprogramming;reprogrammings|επαναπρογραμματισμός|επαναπρογραμματισμού
history;historic;histo;historique|ιστορικό|ιστορικού
record;log|καταγραφή|καταγραφής
records|καταγραφές|καταγραφών
list|λίστα|λίστας
memory|μνήμη|μνήμης
operation point|σημείο λειτουργίας
field|πεδίο|πεδίου
part|τμήμα|τμήματος
type|τύπος|τύπου
index|δείκτης|δείκτη
date|ημερομηνία|ημερομηνίας
start|έναρξη|έναρξης
stop|διακοπή|διακοπής
restart|επανεκκίνηση|επανεκκίνησης
opening|άνοιγμα|ανοίγματος
closing|κλείσιμο|κλεισίματος
end;ending|λήξη|λήξης
beginning|αρχή|αρχής
action|ενέργεια|ενέργειας
scenario|σενάριο|σεναρίου
signal validity;validity|εγκυρότητα|εγκυρότητας
selection|επιλογή|επιλογής
warning;alert;alerte|προειδοποίηση|προειδοποίησης
reminder|υπενθύμιση|υπενθύμισης
road|δρόμος|δρόμου
management|διαχείριση|διαχείρισης
sleep|αναμονή|αναμονής
reset|επαναφορά|επαναφοράς
slope|κλίση|κλίσης
start up|εκκίνηση|εκκίνησης
hysteresis;hys|υστέρηση|υστέρησης
ratio|λόγος|λόγου
on;active;actif;active state;actif oui|ενεργό
off;inactive;inactif;non actif|ανενεργό
disabled;deactivated;desactive;désactivé;inhibited|απενεργοποιημένο
enabled;activated;activé|ενεργοποιημένο
false;no;non|όχι
true;yes;oui|ναι
without;sans|χωρίς
with;avec|με
present;présent|παρόν
pressed;appuye;appuyé|πατημένο
released;relache;relâché|σε ελεύθερη θέση
opened;open;ouvert;ouverte|ανοικτό
closed;ferme;fermé;fermée|κλειστό
locked;verrouille|κλειδωμένο
unlocked;deverrouille|ξεκλείδωτο
stopped;arrete;arrêté|σε στάση
started|έχει ξεκινήσει
running;en marche|σε λειτουργία
not running|εκτός λειτουργίας
detected|ανιχνεύθηκε
available;disponible|διαθέσιμο
unavailable;n a;data not available|μη διαθέσιμο
invalid;invalide;invalid value|μη έγκυρο
valid;valide|έγκυρο
data not available & default value;data not available default value|μη διαθέσιμα δεδομένα · προεπιλεγμένη τιμή
unconfigured|χωρίς διαμόρφωση
configured|διαμορφωμένο
allowed;authorized|επιτρέπεται
forbidden|απαγορεύεται
unknown;inconnu|άγνωστο
ok|εντάξει
nok;not ok|μη κανονικό
normal;nominal|κανονικό
safe|ασφαλές
standard|τυπικό
extended|εκτεταμένο
learned;learnt|έχει γίνει εκμάθηση
not learnt|χωρίς εκμάθηση
failed|αποτυχία
complete;completed;finished|ολοκληρώθηκε
incomplete;not completed|δεν ολοκληρώθηκε
not started|δεν έχει ξεκινήσει
no request|χωρίς αίτημα
no reduction|χωρίς μείωση
not defined;undefined|χωρίς ορισμό
not set|δεν έχει οριστεί
not connected;disconnected|αποσυνδεδεμένο
connected|συνδεδεμένο
in progress|σε εξέλιξη
not in progress|εκτός εξέλιξης
clutchtravel sw not active|διακόπτης διαδρομής συμπλέκτη ανενεργός
clutchtravel sw active|διακόπτης διαδρομής συμπλέκτη ενεργός
clutchtravel sw unavailable|διακόπτης διαδρομής συμπλέκτη μη διαθέσιμος
clutchtravel not used|δεν χρησιμοποιείται η διαδρομή συμπλέκτη
front;avant|εμπρός
rear;arriere;arrière|πίσω
left;lh;gauche|αριστερά
right;rh;droit;droite|δεξιά
center;centre;central|κέντρο
upper|άνω
lower|κάτω
exterior;external;externe;exterieur;outside|εξωτερικά
inside;inside of;internal;interior;interne;interieur|εσωτερικά
downstream;after catalyst|κατάντη
upstream;before catalyst|ανάντη
inlet;intake;admission|εισαγωγή|εισαγωγής
outlet|έξοδος|εξόδου
requested;required;demanded|ζητούμενη τιμή
estimated;estimation;estimated value|εκτιμώμενη τιμή
current value|τρέχουσα τιμή
actual;real;reel|πραγματική τιμή
measured|μετρούμενη τιμή
calculated;computed|υπολογισμένη τιμή
filtered;filt|φιλτραρισμένη τιμή
unfiltered;raw|ακατέργαστη τιμή
average;mean;avg;moyenne|μέσος όρος|μέσου όρου
minimum;min|ελάχιστο
maximum;max|μέγιστο
high;haut|υψηλό
low;bas|χαμηλό
medium;middle|μεσαίο
slow|αργό
fast|γρήγορο
small|μικρό
large|μεγάλο
cold;froid|κρύο
hot;chaud|θερμό
warm|ζεστό
full|πλήρες
empty|κενό
manual|χειροκίνητο
automatic;auto|αυτόματο
fixed|σταθερό
corrected|διορθωμένη τιμή
adaptive|προσαρμοζόμενο
stored;memorized;memorised|αποθηκευμένη τιμή
last;dernier;derniere|τελευταία τιμή
first;premier|πρώτη τιμή
second|δεύτερο
previous;precedent|προηγούμενη τιμή
new;nouveau|νέα τιμή
initial|αρχική τιμή
final|τελική τιμή
positive|θετικό
negative|αρνητικό
bad|μη αποδεκτό
good|καλό
main;principal|κύριο
total|σύνολο|συνόλου
accumulated;cumulative|αθροιστικά
absolute|απόλυτη τιμή
relative|σχετική τιμή
real time|πραγματικός χρόνος|πραγματικού χρόνου
without fault|χωρίς βλάβη
no data|χωρίς δεδομένα
no value|χωρίς τιμή
not;non pas|όχι
not closed|δεν έχει κλείσει
not opened|δεν έχει ανοίξει
warning|προειδοποίηση|προειδοποίησης
default|προεπιλογή|προεπιλογής
defaut;défaut;fault|βλάβη|βλάβης
reprogramming;reprogrammings|επαναπρογραμματισμός|επαναπρογραμματισμού
number of reprogrammings|πλήθος επαναπρογραμματισμών
date of reprogramming|ημερομηνία επαναπρογραμματισμού
time of reprogramming|ώρα επαναπρογραμματισμού
crc of log save|CRC αποθήκευσης αρχείου καταγραφής
save marking|σήμανση αποθήκευσης
supplier number|αριθμός προμηθευτή
power optical capter tp|τροφοδοσία οπτικού αισθητήρα TP
clutch number|αριθμός συμπλέκτη
security log|αρχείο καταγραφής ασφαλείας|αρχείου καταγραφής ασφαλείας
busload;bus load|φορτίο διαύλου|φορτίου διαύλου
cell|στοιχείο|στοιχείου
dayintensity|ένταση ημέρας
nightintensity|ένταση νύχτας
color;colour|χρώμα|χρώματος
blowerstatena|κατάσταση ανεμιστήρα ΝΑ
blower|ανεμιστήρας καμπίνας|ανεμιστήρα καμπίνας
none;aucun;aucune|κανένα
enable|ενεργοποίηση
disable|απενεργοποίηση
reserved;reserve;réservé|δεσμευμένο
north|βορράς
south|νότος
east|ανατολή
west|δύση
reached|επιτεύχθηκε
not reached|δεν επιτεύχθηκε
close|κλειστό
reverse gear not reached|εκτός όπισθεν
reverse gear reached|σε όπισθεν
pressure switch open|ανοικτή επαφή
pressure switch close|κλειστή επαφή
ext motor fan1 off;ext motor fan2 off|ανεμιστήρας εκτός λειτουργίας
ext motor fan1 on;ext motor fan2 on|ανεμιστήρας σε λειτουργία
safetyline bdu on|ενεργή γραμμή ασφαλείας BDU
safetyline bdu off|ανενεργή γραμμή ασφαλείας BDU
button sw off|διακόπτης ανενεργός
button sw on|διακόπτης ενεργός
compressor clutch off|συμπλέκτης εκτός εμπλοκής
compressor clutch on|συμπλέκτης σε εμπλοκή
no primary ignition supply|χωρίς κύρια τροφοδοσία ανάφλεξης
primary ignition supply|κύρια τροφοδοσία ανάφλεξης
no weak oil pressure warning|χωρίς προειδοποίηση χαμηλής πίεσης λαδιού
weak oil pressure warning|προειδοποίηση χαμηλής πίεσης λαδιού
refuse to sleep|αναστολή μετάβασης σε αναμονή
ready to sleep|έτοιμο για αναμονή
no ac compressor clutch default|χωρίς βλάβη συμπλέκτη συμπιεστή
ac compressor clutch default|βλάβη συμπλέκτη συμπιεστή
no ac compressor valve default|χωρίς βλάβη βαλβίδας συμπιεστή
ac compressor valve default|βλάβη βαλβίδας συμπιεστή
no battery warning requested|χωρίς αίτημα προειδοποίησης μπαταρίας
battery warning requested|αίτημα προειδοποίησης μπαταρίας
battery weak|χαμηλή φόρτιση μπαταρίας
battery in charge|φόρτιση μπαταρίας
no oil pressure switch fault warning requested|χωρίς αίτημα προειδοποίησης για τον διακόπτη πίεσης λαδιού
oil pressure switch fault warning requested|αίτημα προειδοποίησης βλάβης διακόπτη πίεσης λαδιού
no minimum consumption requested|χωρίς αίτημα ελάχιστης κατανάλωσης
minimum consumption requested|αίτημα ελάχιστης κατανάλωσης
primary ign supply relay ctrl off|έλεγχος κύριου ρελέ ανάφλεξης ανενεργός
primary ign supply relay ctrl on|έλεγχος κύριου ρελέ ανάφλεξης ενεργός
front defrost not engaged|αποθάμβωση παρμπρίζ ανενεργή
front defrost engaged|αποθάμβωση παρμπρίζ ενεργή
no neutral switch failure display|χωρίς ένδειξη βλάβης διακόπτη νεκράς
neutral switch failure display|ένδειξη βλάβης διακόπτη νεκράς
no bdu command line failure in|χωρίς βλάβη εισόδου εντολής BDU
bdu command line failure|βλάβη γραμμής εντολής BDU
unavalaible;unavalaible value|μη διαθέσιμη τιμή
idle speed inhibition requested|αίτημα αναστολής ρελαντί
idle speed inhibition not requested|χωρίς αίτημα αναστολής ρελαντί
not requested;no requested|δεν ζητήθηκε
no display request|χωρίς αίτημα ένδειξης
no ss state display request;no request display ss|χωρίς αίτημα ένδειξης διακοπής και επανεκκίνησης
no stop auto display request|χωρίς αίτημα ένδειξης αυτόματης διακοπής
driver nappe unavailable|αισθητήρας καθίσματος οδηγού μη διαθέσιμος
driver nappe detected|ανιχνεύθηκε αισθητήρας καθίσματος οδηγού
driver nappe not detected|δεν ανιχνεύθηκε αισθητήρας καθίσματος οδηγού
driver nappe not used|δεν χρησιμοποιείται ο αισθητήρας καθίσματος οδηγού
bdu not about to open|δεν επίκειται άνοιγμα BDU
bdu about to open|επίκειται άνοιγμα BDU
no floating mode|εκτός συντηρητικής φόρτισης
start auto unavailable|αυτόματη εκκίνηση μη διαθέσιμη
start auto authorized|επιτρέπεται η αυτόματη εκκίνηση
start auto not authorized|δεν επιτρέπεται η αυτόματη εκκίνηση
alternator unknown|μη αναγνωρισμένος εναλλάκτης
no event occured since last raz|κανένα συμβάν από την τελευταία επαναφορά
no error occurred|δεν σημειώθηκε σφάλμα
no stop request|χωρίς αίτημα διακοπής
not checked;no checked;non controle|δεν ελέγχθηκε
not activ|ανενεργό
no used;non utilise|δεν χρησιμοποιείται
non detecte|δεν ανιχνεύθηκε
non programme|δεν έχει προγραμματιστεί
no default|χωρίς βλάβη
not deployed|δεν έχει πυροδοτηθεί
not fitted|δεν έχει τοποθετηθεί
not configurated|χωρίς διαμόρφωση
not curently pressed;no pressed|δεν έχει πατηθεί
driver door open;driver door opened|ανοικτή πόρτα οδηγού
driver door close;driver door closed|κλειστή πόρτα οδηγού
rear right door open;rear right door opened|ανοικτή πίσω δεξιά πόρτα
rear left door open;rear left door opened|ανοικτή πίσω αριστερή πόρτα
rear right door close;rear right door closed|κλειστή πίσω δεξιά πόρτα
rear left door close;rear left door closed|κλειστή πίσω αριστερή πόρτα
front left wheel speed;left front wheel speed;vitesse roue avant gauche|ταχύτητα εμπρός αριστερού τροχού
front right wheel speed;right front wheel speed;vitesse roue avant droite|ταχύτητα εμπρός δεξιού τροχού
rear left wheel speed;left rear wheel speed;vitesse roue arriere gauche|ταχύτητα πίσω αριστερού τροχού
rear right wheel speed;right rear wheel speed;vitesse roue arriere droite|ταχύτητα πίσω δεξιού τροχού
brake fluid pressure;pression de freinage|πίεση πέδησης
sensor internal temperature|εσωτερική θερμοκρασία αισθητήρα
vitesse vehicule;vitesse du vehicule|ταχύτητα οχήματος
tension alimentation;tension d alimentation|τάση τροφοδοσίας
temperature eau moteur;temperature liquide de refroidissement|θερμοκρασία ψυκτικού κινητήρα
pression de suralimentation|πίεση υπερπλήρωσης
pression rampe;pression rail|πίεση ράγας καυσίμου
steering wheel angle;angle volant|γωνία τιμονιού
acceleration laterale;lateral acceleration|πλευρική επιτάχυνση
longitudinal acceleration;acceleration longitudinale|διαμήκης επιτάχυνση
wake up status|κατάσταση αφύπνισης
engine status rna;enginestatus rna|κατάσταση κινητήρα RNA
voltage battery|τάση μπαταρίας
exhaust gas temperature|θερμοκρασία καυσαερίων
battery state of charge;battery soc;soc battery|στάθμη φόρτισης μπαταρίας
battery state of health;battery soh|κατάσταση υγείας μπαταρίας
differential pressure|διαφορική πίεση|διαφορικής πίεσης
thrust|ώση|ώσης
physical|φυσική τιμή
remaining|υπόλοιπο
acquisition|λήψη|λήψης
array|πίνακας|πίνακα
sequence|ακολουθία|ακολουθίας
edge|ακμή|ακμής
commanded|εντολή|εντολής
desired|επιθυμητή τιμή
analog;analogic|αναλογικό σήμα
vacuum|υποπίεση|υποπίεσης
mastervac|σερβόφρενο|σερβόφρενου
track|κανάλι|καναλιού
primary|πρωτεύον
saved|αποθηκευμένο
process|διαδικασία|διαδικασίας
loop|βρόχος|βρόχου
calculation|υπολογισμός|υπολογισμού
strategy|στρατηγική|στρατηγικής
update|ενημέρωση|ενημέρωσης
cumulated|αθροιστικά
specific|ειδικό
indicating|ένδειξη
variable|μεταβλητή|μεταβλητής
highway|αυτοκινητόδρομος|αυτοκινητόδρομου
urban|αστική διαδρομή
coefficient|συντελεστής|συντελεστή
satellite|δορυφόρος|δορυφόρου
diagnosis|διάγνωση|διάγνωσης
resolution|ανάλυση|ανάλυσης
interface|διεπαφή|διεπαφής
exchange|ανταλλαγή|ανταλλαγής
information|πληροφορία|πληροφορίας
starting|εκκίνηση|εκκίνησης
glasshatch|πίσω κρύσταλλο|πίσω κρυστάλλου
underhood|χώρος κινητήρα|χώρου κινητήρα
anti hijack|προστασία από παραβίαση εν κινήσει
steeringlock|κλειδαριά τιμονιού|κλειδαριάς τιμονιού
steering lock|κλειδαριά τιμονιού|κλειδαριάς τιμονιού
childlock;child lock|παιδική ασφάλεια|παιδικής ασφάλειας
superlock|διπλό κλείδωμα|διπλού κλειδώματος
superlocked|διπλά κλειδωμένο
link quality|ποιότητα σύνδεσης
device|συσκευή|συσκευής
address|διεύθυνση|διεύθυνσης
bluetooth device|συσκευή Bluetooth|συσκευής Bluetooth
ctrl|έλεγχος|ελέγχου
start|εκκίνηση|εκκίνησης
stop|διακοπή|διακοπής
for each|ανά
for|για
from|από
at|σε
in|σε
to|προς
by|από
between|μεταξύ
and;et|και
or;ou|ή
during|κατά
when|όταν
after|μετά
before|πριν
each|ανά
is|είναι
used|σε χρήση`;
