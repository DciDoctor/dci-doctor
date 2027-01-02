# Dci Doctor

**Android 2.8.5 beta · Ελληνικά / English · [Dcidoctor](https://github.com/DciDoctor)**

| Εφαρμογή | Λήψη για Android 8+ | Περιεχόμενο |
| --- | --- | --- |
| Dci Doctor | [Dci-Doctor-v2.8.5.apk](https://github.com/DciDoctor/dci-doctor/releases/download/v2.8.5-beta/Dci-Doctor-v2.8.5.apk) | Ζωντανές μετρήσεις, έλεγχος αισθητήρων και υπολογιστής ταξιδιού. Μόνο ανάγνωση. |

[Ιστότοπος](https://dci-doctor.bronzewoodpecker2048.chatgpt.site/) · [Σημειώσεις έκδοσης και SHA-256](https://github.com/DciDoctor/dci-doctor/releases/tag/v2.8.5-beta)

Για να ενημερώσεις την 2.8.4, άνοιξε το αρχείο της 2.8.5 και πάτησε «Ενημέρωση».

![Dci Doctor με κινητήρα dCi](docs/dci-cover.png)

## Τι άλλαξε στην 2.8.5 beta

- **Nissan Qashqai J10 και J11 με K9K 1.5 dCi ή R9M 1.6 dCi**. Στην καρτέλα **Όχημα → Προβολή VIN και κινητήρα** μπορείς να ελέγξεις τον πλήρη αριθμό πλαισίου και τον κινητήρα που αντιστοιχεί στο VIN.
- Η εφαρμογή δοκιμάζει και τη γενική διεύθυνση OBD όταν χρειάζεται. Οι στροφές και η τάση ECU προέρχονται από τη μονάδα κινητήρα. Στις **Μετρήσεις → Λοιπά → Μονάδες Nissan · OBD** βλέπεις χωριστά τις μονάδες που απαντούν.
- Πέρασαν 14 σενάρια με προσομοίωση ELM327. Εκκρεμεί επιβεβαίωση σε πραγματικό Qashqai. Η αντιστοίχιση του VIN από μόνη της δεν επιβεβαιώνει την έκδοση λογισμικού κάθε μονάδας.

**English** · Qashqai J10 and J11 with K9K or R9M engines now support additional VIN and OBD reading paths. Open **Vehicle → Show VIN and engine** to review identification. Supported OBD responders are listed individually under **Live data → Other → Nissan modules · OBD**. Tested with a simulated ELM327. Physical vehicle validation is pending.

## Προηγούμενες εκδόσεις

### 2.8.4 beta

- Νέα αρχική εικόνα με μοτέρ dCi και όνομα δημιουργού Dcidoctor.
- Σε συμβατές Mercedes-Benz άνοιξε **Μετρήσεις → Λοιπά → Μονάδες Mercedes-Benz · OBD** ή τον **Έλεγχο αισθητήρων**. Οι ενδείξεις ομαδοποιούνται ανά διεύθυνση CAN. Πάτησε το εικονίδιο γραφήματος για την εξέλιξη μιας τιμής.
- Η αντιστοίχιση του VIN καλύπτει 13 καταχωρίσεις μοντέλων και γενεών. Το Citan και η T-Class W420 μοιράζονται προφίλ μέχρι να επιβεβαιωθεί η παραλλαγή. Τα διαθέσιμα δεδομένα εξαρτώνται από τις μονάδες που απαντούν και τις συμβατές εκδόσεις λογισμικού. Δεν έχει επιβεβαιωθεί κάλυψη κάθε μονάδας.

**Android 2.8.4 beta** · The app is read-only. Mercedes-Benz live readings appear under **Live data → Other** or **Sensors**, grouped by CAN responder. Vehicle and ECU support varies. Tests used simulated traffic, with no physical Mercedes-Benz validation.

**Νέο στην 2.8.3 beta** · Μετρήσεις → Υπολογιστής ταξιδιού. Στο γρανάζι δήλωσε τη χωρητικότητα του ρεζερβουάρ, το απόθεμα, την τιμή πετρελαίου και προαιρετικά τη συνήθη κατανάλωση. Η αυτονομία σε km και μίλια αποτελεί εκτίμηση. Η εφαρμογή παραμένει μόνο για ανάγνωση.

**New in 2.8.3 beta** · Open Measurements → Trip computer. The gear opens tank capacity, reserve, diesel price and typical consumption settings. Distance, fuel consumption, time, cost and estimated range depend on available engine data.

Η αναζήτηση περιλαμβάνει 20 καταχωρίσεις μοντέλων και γενεών για **R9M 1.6 dCi** και 28 για **F9Q 1.9 dCi**. Γράψε τον κωδικό του κινητήρα στην αναζήτηση μοντέλου.

**New in 2.8.2 beta.** Search for R9M or F9Q to find candidate vehicles. The app reads available signals from matched ECUs. Model names alone do not enable proprietary requests. Vehicles without a matched network can use supported generic OBD readings after VIN verification. Tests used simulated traffic. The iOS folder contains an Xcode project.

## Έργο

Πλήρες έργο Android και iOS για ζωντανές μετρήσεις dCi και ελέγχους αισθητήρων. Η εφαρμογή Android υποστηρίζει συμβατούς αντάπτορες ELM327 μέσω Bluetooth Classic, Wi-Fi και BLE. Το έργο iOS υποστηρίζει BLE και Wi-Fi.

[Οδηγός χρήσης](docs/GUIDE.md) · [Οδηγίες Xcode](ios/README.md) · [Διαδικτυακή επίδειξη με εικονικό αυτοκίνητο](https://dci-doctor-demo.bronzewoodpecker2048.chatgpt.site/)

## Κινητήρες και έλεγχοι στην 2.8.2 beta

- Σε συμβατές εκδόσεις EDC17C84 προστέθηκαν αντιστοιχίσεις για την επιθυμητή πίεση στη ράγα καυσίμου, τη ροή αέρα και τις εντολές EGR και πεταλούδας.
- Για παλαιότερες εκδόσεις Bosch EDC16 και EDC15C προστέθηκαν 90 πεδία σε οκτώ ορισμούς CAN και KWP2000. Ορισμένες μονάδες χρησιμοποιούνται σε περισσότερους κινητήρες.
- Η εφαρμογή ελέγχει τις διαθέσιμες μονάδες ανά δίκτυο, όπως ABS, καμπίνα, τροφοδοσία, μπαταρία και κλιματισμό. Οι έλεγχοι προσαρμόζονται στην κατάσταση του κινητήρα και απορρίπτουν παλιές τιμές και αποκρίσεις από άλλη μονάδα.
- Η παρουσία ενός μοντέλου στον κατάλογο δεν εγγυάται πλήρη κάλυψη. Οι [δοκιμές](tests/verification.txt) έγιναν με προσομοίωση, χωρίς φυσικό αυτοκίνητο.

## Android Auto · 2.8.2 beta

Δοκιμαστική προβολή κατάστασης ELM327 με την Android for Cars App Library. Η λήψη APK από το GitHub ενημερώνει το κινητό. Για την οθόνη πραγματικού αυτοκινήτου απαιτείται εγκατάσταση από έμπιστη πηγή, όπως κανάλι εσωτερικών δοκιμών Google Play. Η έκδοση αυτή δεν έχει διανεμηθεί μέσω Play ούτε έχει εγκριθεί από την Google. [Περιορισμοί δοκιμών Android Auto](https://developer.android.com/training/cars/testing).

1. Με το αυτοκίνητο σταθμευμένο σύνδεσε το κινητό στον ELM327. Η επιλογή **Όχημα → Ρυθμίσεις → Android Auto** είναι ενεργή από προεπιλογή και αποθηκεύεται τοπικά.
2. Γύρισε στις **Μετρήσεις** και περίμενε να ολοκληρωθεί η αναγνώριση VIN και κινητήρα CAN. Άφησε ανοιχτή την καρτέλα. Αν αλλάξεις καρτέλα ή μονάδα, σταματά η προβολή τιμών στο Android Auto.
3. Σε συμβατή εγκατάσταση άνοιξε το Dci Doctor στο Android Auto. Εμφανίζονται στροφές, σχετική πίεση τούρμπο και τάση τροφοδοσίας της ECU όπου υποστηρίζονται. Η τάση ECU δεν αντιστοιχεί απαραίτητα στην τάση στους πόλους της μπαταρίας.
4. Ένδειξη «—» σημαίνει ότι δεν υπάρχει πρόσφατη έγκυρη μέτρηση. Η επίδειξη, η K-Line, άλλη διεύθυνση κινητήρα ή αμφίβολο VIN αποκλείονται. Το κλείσιμο της εφαρμογής στο κινητό διακόπτει τη ροή.

Η οθόνη του αυτοκινήτου χρησιμοποιεί τρεις σταθερές γραμμές κειμένου. Δεν περιλαμβάνει κινούμενα όργανα, ρυθμίσεις, επικοινωνία με άλλες μονάδες ή δυνατότητα εγγραφής. Οι δοκιμές σε προσομοίωση δεν επιβεβαιώνουν λειτουργία σε πραγματικό όχημα.

**English** · This experimental ELM327 status panel requires installation from a trusted source for in-car testing. The GitHub APK updates the phone app only. While parked, connect a real adapter and open Live data. The Vehicle → Settings → Android Auto switch defaults to on. A compatible host can show RPM, relative boost and ECU supply voltage. This build has no Play distribution or approval.

## Γλώσσα στην 2.7.5 beta

Στην αρχική οθόνη σύνδεσης ή στο **Όχημα → Ρυθμίσεις → Γλώσσα**, πάτησε 🇬🇷 για ελληνικά ή 🇬🇧 για αγγλικά. Η αλλαγή ισχύει αμέσως και αποθηκεύεται στη συσκευή. Η πρώτη εκκίνηση γίνεται στα ελληνικά.

**English** · Tap 🇬🇧 on the connection screen or under **Vehicle → Settings → Language**. Tap 🇬🇷 to switch back to Greek. Your choice is saved locally. Switching languages keeps the current session open.

Οι ενδείξεις, τα μενού και οι νέες αναφορές χρησιμοποιούν την επιλεγμένη γλώσσα. Το VIN, τα αναγνωριστικά, οι μονάδες μέτρησης και οι παλιές καταγραφές διατηρούνται. Τα παράθυρα δικαιωμάτων του τηλεφώνου ακολουθούν τις ρυθμίσεις του λειτουργικού συστήματος.

## Τι αλλάζει στην 2.7.4 beta

- Βελτιωμένη αναγνώριση για Renault Kadjar, Clio, Scénic και Grand Scénic, καθώς και για συμβατές εκδόσεις Dacia.
- Πρόσθετοι έλεγχοι για τροχούς, καμπίνα, κλιματισμό και τροφοδοσία, όπου τα υποστηρίζει η αναγνωρισμένη μονάδα.
- Έλεγχος της προέλευσης των ενδείξεων ώστε να απορρίπτονται απαντήσεις από διαφορετικό εγκέφαλο.

Οι δοκιμές έγιναν σε προσομοίωση. Η κάλυψη εξαρτάται από τη γενιά, τον εξοπλισμό και το λογισμικό κάθε μονάδας. Τα Duster III, Sandero III και Jogger δεν έχουν ακόμη πλήρη αντιστοίχιση μονάδων.

Η δοκιμή `tests/model_audit.py` καλύπτει 5.343 συνδυασμούς διαδρομής και αναγνωριστικού κινητήρα σε 125 διατάξεις. Οι συνδυασμοί αυτοί δεν αντιστοιχούν σε αριθμό αυτοκινήτων.

## Τι αλλάζει στην 2.7.3 beta

- Το καντράν αξιοποιεί πρόσθετα πεδία ανά έκδοση ECU, με χωριστή διαδρομή ανάγνωσης για κινητήρες 29 bit. Η πίεση τούρμπο χρειάζεται έγκυρες τιμές MAP και ατμοσφαιρικής πίεσης από την ίδια ECU.
- Η πρώτη ανάγνωση μοιράζεται μεταξύ των μονάδων. Η εφαρμογή ελέγχει τις ενδείξεις εγκυρότητας της μπαταρίας και προσφέρει γραφήματα για τις αριθμητικές μετρήσεις κάθε ενεργής μονάδας.
- Από τις 135 εγγραφές μοντέλων και γενεών, 74 συνδέονται με τουλάχιστον μία διαδρομή δικτύου και 65 με τουλάχιστον μία αντιστοίχιση της νέας ευρετηρίασης κινητήρα. Το σύνολο αφορά ολόκληρο τον υπάρχοντα κατάλογο, που περιλαμβάνει και παλαιότερα μοντέλα. Η κάλυψη για όλα τα dCi από το 2010 παραμένει μερική.
- Δες την [κάλυψη ανά μοντέλο](data/fleet_models.csv) και τα [στοιχεία ανά έργο](data/fleet_coverage.csv). Οι αριθμοί περιγράφουν τους ενσωματωμένους ορισμούς. Οι δοκιμές έγιναν σε προσομοίωση, χωρίς πραγματικό όχημα.

Για να αναπαραγάγεις το ευρετήριο και τους πίνακες εκτέλεσε από τη ρίζα του έργου τις ακόλουθες εντολές.

```bash
python3 tools/prepare_catalog.py
python3 data/fleet_index.py
python3 data/fleet_models.py
```

## Εγκατάσταση σε Android

- Το APK περιλαμβάνει τα δεδομένα αισθητήρων. Η απλή έκδοση 2.8.5 beta έχει `versionCode 43`.
- Η παλαιότερη εφαρμογή `gr.k9k.doctor.modules` διατηρεί χωριστά το δικό της ιστορικό και τις δικές της ρυθμίσεις.

## Έλεγχοι Android Auto

Η εντολή `gradle -p car testDebugUnitTest` δοκιμάζει την οθόνη με AndroidX TestCarContext και Robolectric. Η εντολή `bash tests/run.sh` ελέγχει επιπλέον τα πλαίσια CAN και την επικοινωνία με το κινητό. Για δοκιμή με το [Desktop Head Unit](https://developer.android.com/training/cars/testing/dhu), ξεκίνησε με παρκαρισμένο όχημα και σύνδεσε τον ELM327 από το κινητό. Επαλήθευσε ότι οι ενδείξεις παύουν στην αποσύνδεση. Η δοκιμή με πραγματική οθόνη απαιτεί διανομή από έμπιστη πηγή.

## Μεταγλώττιση Android

Χρειάζονται Bash, Python 3, JDK 17, Gradle 8.14.3, Android SDK 36 και Build Tools 35.0.0. Ρύθμισε το ANDROID_HOME και, αν χρειάζεται, το BT. Η πρώτη μεταγλώττιση επιλύει τις εξαρτήσεις AndroidX από Google Maven και Maven Central. Η εντολή gradle -p car assembleRelease παράγει μόνο το εγγενές τμήμα χωρίς τα δεδομένα. Για το πλήρες APK εκτέλεσε το build.sh από τη ρίζα του έργου.

```bash
bash build.sh
```

Η προεπιλεγμένη μεταγλώττιση δημιουργεί το `build/Dci-Doctor-unsigned.apk`. Για τοπική διανομή όρισε το `DCI_KEYSTORE` σε αρχείο εκτός του αποθετηρίου και το `DCI_CERT_SHA256` στο αναμενόμενο αποτύπωμα του δικού σου πιστοποιητικού, με 64 δεκαεξαδικά ψηφία χωρίς διαχωριστικά. Αν υπάρχουν πολλά κλειδιά, όρισε και το `DCI_KEY_ALIAS`. Το εργαλείο ζητά τον κωδικό στο τερματικό. Για αυτοματισμούς χρησιμοποίησε το `DCI_STOREPASS` μέσω ασφαλούς διαχείρισης μυστικών.

Το `build/Dci-Doctor.apk` παράγεται μόνο μετά την επιτυχή επαλήθευση και τον έλεγχο ευθυγράμμισης. Για ενημερώσεις της επίσημης εφαρμογής χρησιμοποίησε το APK από το GitHub Releases.

## Δεδομένα και iOS

Τα 13 αρχεία στο `signals/parts` αποθηκεύουν μία πλήρη βάση. Το Android τη συναρμολογεί αυτόματα και ελέγχει το SHA-256 πριν από τη συμπίεση. Για το Xcode εκτέλεσε μία φορά από τη ρίζα του έργου την εντολή `python3 tools/prepare_catalog.py --ios`. Έπειτα άνοιξε το `ios/DciDoctor.xcodeproj` σε Mac και διάλεξε την ομάδα υπογραφής σου στην Apple. Η υπογραφή Android δεν χρησιμοποιείται στο iOS.

## Δοκιμές

Για τις δοκιμές διεπαφής χρειάζονται Node.js, Python Playwright και Chromium. Η μεταβλητή `CHROMIUM` επιλέγει το εκτελέσιμο του προγράμματος περιήγησης.

```bash
bash tests/run.sh
python3 tools/prepare_catalog.py --ios
python3 ios/Tests/verify.py
python3 ios/Tests/smoke.py
```

Για έλεγχο με τον προσομοιωτή της Apple εκτέλεσε `bash ios/Tests/check-mac.sh` σε Mac με Xcode. Η κάλυψη εξαρτάται από την έκδοση λογισμικού και τον εξοπλισμό κάθε αυτοκινήτου. Οι δοκιμές προσομοίωσης δεν πιστοποιούν συμβατότητα με φυσικό όχημα.

## Διανομή

Ο πηγαίος κώδικας της απλής έκδοσης είναι δημόσιος. Στις [εκδόσεις του GitHub](https://github.com/DciDoctor/dci-doctor/releases) θα βρεις το APK και το αρχείο SHA256SUMS για τον έλεγχο ακεραιότητας της λήψης.
