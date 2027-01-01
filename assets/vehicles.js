'use strict';
// A generation represents the diesel variants only, sometimes limited to one market.
// Format: stable ID, name, DDT project keys, other terms, sample engine suffixes, note.
// Project keys are hints for browsing. They do not select an ECU or permit new commands.
const vehicles=[];
function brandModels(brand,aliases,lines){
 for(const line of lines.trim().split('\n')){
  const [id,name,projects='',terms='',samples='',note='']=line.trim().split('|');
  vehicles.push({id,brand,aliases,name,projects:projects?projects.split(' '):[],terms,samples,note});
 }
}
brandModels('Renault','Ρενό Ρενώ Reno',`
r-ma2|Master II|X70 X70PH3|Μάστερ Van Fourgon||dCi
r-ma3|Master III|X62 X62PH2|Μάστερ Van Fourgon M9T 2.3 2299||2.3 dCi
r-ma4|Master IV|XDD XDE|Μάστερ Blue Van Fourgon||Blue dCi
r-tr2|Trafic II|X83 X83PH2 X83PH3|Τράφικ Traffic M9R G9U Van||dCi
r-tr3|Trafic III|X82 X82PH2|Τράφικ Traffic R9M M9R Van 1.6 2.0||dCi
r-es4|Espace IV|X81 X81PH2 X81PH3 X81PH4|Εσπάς Εσπας Grand M9R||dCi
r-es5|Espace V|XFC XFCPH2|Εσπάς Εσπας Grand R9M M9R JFC||dCi
r-ko1|Koleos I|H45|Κολεός Κολέος M9R HY||dCi
r-ko2|Koleos II|XZG XZGPH2 XZGPH3|Κολεός Κολέος HZG R9M M9R||dCi
r-ala|Alaskan|U60|Αλασκαν Pick-up||dCi
r-mas|Mascott|X24|Μασκοτ Trucks||dCi
r-cl2|Clio II|X65|Κλιο Campus Storia B65 BB CB|700 702 704 710 712 714 716 718 740
r-cl3|Clio III|X85|Κλιο Grandtour Estate BR CR KR|714 750 752 764 766 768 770 772 774
r-cl4|Clio IV|X98 X98PH2|Κλιο Estate Grandtour Sports Tourer BH KH|612 628 629 638 639 646 830 838
r-cl5|Clio V|XJA XJAPH2|Κλιο C1A BJA Blue|854 862 872 876
r-ca1|Captur I|X87 X87PH2|Καπτουρ Καπτούρ J87 J5|628 629 638 646 830 838 856
r-ca2|Captur II|XJB|Καπτουρ HJB C1A Blue|872 873
r-cai|Captur · Ινδία|XHA XHAPH2|Καπτουρ India Kaptur||Έκδοση dCi Ινδίας
r-me2|Mégane II|X84 X84PH2|Μεγκαν Μεγκάν Sedan Grandtour Estate CC Coupé Cabriolet BM CM KM LM EM|722 724 728 729 732 734
r-me3|Mégane III|X95 X95PH2|Μεγκαν Μεγαν Grandtour Estate Sport Tourer Coupe Cabriolet CC BZ DZ KZ EZ|636 656 657 830 832 834 836 837 846
r-me4|Mégane IV|XFB XFBPH2|Μεγκαν Μεγαν Grandtour Sport Tourer Estate B9 K9 Blue|646 648 656 657 674 675 676 677 854 872 873 876 877
r-me4s|Mégane IV Sedan|XFF XFFPH2|Μεγκαν Μεγαν GrandCoupé Grand Coupe Saloon LFF Blue|646 656 872
r-sc2|Scénic II|X84 X84PH2|Σενικ Σκενικ J84 JM|722 724 728 729 732 734
r-gs2|Grand Scénic II|X84 X84PH2|Γκραντ Σενικ Σκενικ J84 JM|728 732 734
r-sc3|Scénic III|X95 X95PH2|Σενικ Σκενικ J95 JZ Xmod|636 656 657 830 832 836 837 846
r-gs3|Grand Scénic III|X95 X95PH2|Γκραντ Σενικ Σκενικ J95 JZ|636 656 657 830 832 836 837 846
r-sc4|Scénic IV|XFA XFAPH2|Σενικ Σκενικ Hybrid Assist JFA|500 646 647 648 846
r-gs4|Grand Scénic IV|XFA XFAPH2|Γκραντ Σενικ Σκενικ Hybrid Assist RFA|500 646 647 648 649
r-la3|Laguna III|X91 X91PH2 X91PH3|Λαγκουνα Λαγουνα Estate Grandtour BT KT|780 782 846
r-fl|Fluence|X38|Φλουενς L38|656 657 826 830 832 834 836 837
r-lat|Latitude|X43|Λατιτιουντ L43|782 849
r-tal|Talisman|XFD XFDPH2|Ταλίσμαν Grandtour Estate Sport Tourer LFD KFD|646 647 648 649
r-kad|Kadjar|HFE HFEPH2|Καντζαρ Κατζαρ Blue|646 647 648 649 872 873
r-tw2|Twingo II|X44 X44PH2|Τουινγκο CN|718 740 820
r-mod|Modus|X77 X77PH2|Μοντους Μοδους JP|750 752 760 764 766 768 770 772
r-gmod|Grand Modus|X77PH2|Γκραντ Μοντους Μοδους JP|766 768 770 772
r-kn1|Kangoo I|X76|Κανγκου Κανγκού Καγκου Κανγου Express Rapid Van FC KC|700 702 704 710 714 716 718
r-kn2|Kangoo II|X61 X61PH2|Κανγκου Καγκου Κανγου Express Maxi Rapid Van Grand Be Bop Bebop Compact FW KW|612 628 636 646 647 648 800 802 804 806 808 812 816 872
r-kn3|Kangoo III|XFK|Κανγκου Καγκου Κανγου Grand Express Maxi Rapid Van Blue KFK FFK|876 877
r-exp|Express Van|XJK|Εξπρες Express II Blue Docker|872 876
r-sym1|Symbol / Thalia I|X65|Clio Symbol Sedan Classic Σιμπολ Θαλεια L65|700 706 714 718 740
r-sym2|Symbol / Thalia II|X35|Σιμπολ Θαλεια L35|718 740
r-sym3|Symbol III|X52|Σιμπολ L52|612 626 872
r-dus1|Duster I|X79 X79PH2|Νταστερ India 4x4 HS|796 856 858 884
r-dus2|Duster II|XJD|Νταστερ 4x4 HM|656 658 667 678 858
r-dus3|Duster III||Νταστερ P1310||Ανάλογα με την αγορά
r-log1|Logan I|X90|Λογκαν L90 MCV|700 790 792 794 796 892
r-log2|Logan II|X52|Λογκαν L52 MCV|612 838
r-san1|Sandero I|X90|Σαντερο Σαντερό Stepway B90
r-san2|Sandero II|X52|Σαντερο Stepway B52|612 830
r-dok|Dokker|X67|Ντοκερ Docker Van Stepway|612
r-lod|Lodgy|X92|Λοτζι India Stepway|830
r-pul|Pulse||Παλς K13 India||Ινδία
r-sca|Scala||Σκαλα N17 India||Ινδία
r-tlt|Taliant|XJF|Ταλιάντ LJF Logan III||Ανάλογα με την αγορά
r-kar|Kardian||Καρντιαν Maroc Morocco||Ανάλογα με την αγορά
`);
brandModels('Dacia','Ντατσια Ντασια Ντάτσα Datsia',`
d-du1|Duster I|X79 X79PH2|Νταστερ HS 4x4 4WD|612 626 658 666 667 796 830 856 858 884 892 894 896 898
d-du2|Duster II|XJD X1310|Νταστερ HM Pick-up Pickup 4x4 4WD Blue|656 658 667 872 874 876 878
d-du3|Duster III||Νταστερ P1310 Morocco Maroc||Μαρόκο και επιλεγμένες αγορές
d-lo1|Logan I|X90|Λογκαν MCV L90 K90 LS KS|790 792 796 892
d-lov|Logan Van|X90|Λογκαν Express FS F90|792 794 796 892
d-lop|Logan Pick-up|X90|Λογκαν Pickup US U90|792 796 892
d-lo2|Logan II|X52|Λογκαν MCV Stepway L52 K52 Blue|612 626 830 838 872
d-lo3|Logan III|XJI|Λογκαν LJI Morocco Maroc||Μαρόκο και επιλεγμένες αγορές
d-sa1|Sandero I|X90|Σαντερο Stepway B90|790 792 796 892
d-sa2|Sandero II|X52|Σαντερο Stepway B52 Blue|612 626 830 838 872
d-sa3|Sandero III||Σαντερο Stepway BJI Morocco Maroc||Μαρόκο και επιλεγμένες αγορές
d-do|Dokker|X67|Ντοκερ Docker Van Express Stepway Blue|612 626 830 838 872
d-lod|Lodgy|X92|Λοτζι Stepway Blue|612 626 666 830 846 856 872 876
d-jo|Jogger||Τζογκερ Morocco Maroc||Μαρόκο και επιλεγμένες αγορές
`);
brandModels('Nissan','Νισαν Νισσαν',`
n-al|Almera II · N16|ALMERA|Αλμερα N16E|722
n-cu|Cube · Z12||Κιουμπ|270
n-ju|Juke I · F15|X13A|Τζουκ Juke 1|410 636 646 896
n-ki|Kicks||Κικς India||Ινδία
n-ku|Kubistar|X76|Κουμπισταρ X76 Van|276 700 704 710 714 716 718 722
n-mi3|Micra III · K12|MARCH|Μικρα March|276 704 708 722
n-mi4|Micra IV · K13||Μικρα March Active India||Έκδοση Ινδίας
n-mi5|Micra V · K14|X02E|Μικρα March|628
n-no1|Note I · E11||Νοτε Νοουτ|276 288 400
n-no2|Note II · E12||Νοτε Νοουτ|608 892
n-np|NP200||NP 200 Pick-up Pickup South Africa||Νότια Αφρική
n-nv2|NV200 / Evalia · M20||NV 200 Van Εβαλια|400 608 628 636 646 892
n-nv25|NV250|X61 X61PH2|NV 250 Van|872
n-pu|Pulsar · C13||Παλσαρ
n-qa1|Qashqai I · J10||Κασκαι Κασκαϊ Κασκαη Qashqai+2 Plus 2 JJ10|282 292 430
n-nav|Navara · D23|X60A X60|Navarra Ναβαρα NP300||dCi
n-qa2|Qashqai II · J11||Κασκαι Κασκαϊ Κασκαη|636 646 872
n-su|Sunny · N17||Σανι India||Έκδοση Ινδίας
n-te|Terrano||Τερανο India||Έκδοση Ινδίας
n-ti|Tiida · C11||Τιντα Latio|278
`);
brandModels('Infiniti','Ινφινιτι',`
i-q|Q30 · H15||Q 30 1.5d|480 481
`);
brandModels('Suzuki','Σουζουκι',`
s-ji|Jimny · SN415D||Τζιμνι 4WD DDiS SN 4x4|266 700|1.5 DDiS
`);
brandModels('Mercedes-Benz','Μερσεντες Μερσεντές Mercedes Benz MB Daimler',`
m-cd|C-Class · W205|W205|C180 C200 CDI||Diesel
m-xd|X-Class · W470|X60B|X220 X250 CDI||Diesel
m-a1|A-Class · W176|W176|A160 A180 160d 180d CDI A Klasse Α κλαση||OM607
m-b1|B-Class · W246||B160 B180 160d 180d CDI B Klasse Β κλαση||OM607
m-cl1|CLA · C117 / X117||CLA180 180d CDI Shooting Brake Coupe||OM607
m-gl|GLA · X156||GLA180 180d CDI||OM607
m-ci1|Citan · W415|VS10|Σιταν 108 109 111 CDI Tourer||OM607 / OM608
m-a2|A-Class · W177 / V177||A160 A180 160d 180d Sedan A Klasse Α κλαση||OM608
m-b2|B-Class · W247||B180 180d B Klasse Β κλαση||OM608
m-cl2|CLA · C118 / X118||CLA180 180d Shooting Brake Coupe||OM608
m-ci2|Citan · W420|VS11|Σιταν 108 110 112 CDI Tourer||OM608
m-t|T-Class · W420|VS11|T160 T180 160d 180d T Klasse||OM608
`);
brandModels('Mahindra','Μαχιντρα India',`
ma-l|Logan||Mahindra Renault Λογκαν||Ινδία
ma-v|Verito||Βεριτο||Ινδία
ma-vb|Verito Vibe||Βεριτο||Ινδία
`);
brandModels('Ashok Leyland','Ασοκ Λειλαντ India',`
al-s|Stile||Evalia||Ινδία
`);
brandModels('Renault Samsung','RSM Κορέα Κορεα Samsung Motors Korea Σαμσουνγκ',`
rs-3|SM3 dCi||SM 3 L38
rs-5|SM5 D||SM 5 L43 dCi
rs-6|SM6 dCi||SM 6 LFD XFD
rs-q|QM3||QM 3 X87
`);
const makes=[...new Set(vehicles.map(m=>m.brand))].sort();
const vehicleById=id=>vehicles.find(m=>m.id===id);
const carLabel=m=>m.brand+' '+m.name;
const dciOnly=m=>!!m&&['r-ma2','r-ma3','r-ma4','r-tr2','r-tr3','r-es4','r-es5','r-ko1','r-ko2','r-ala','r-mas','n-nav','m-cd','m-xd'].includes(m.id);
const variant=m=>dciOnly(m)?m.note:m.brand==='Mercedes-Benz'?m.note+' · 1.461 cm³ · παράγωγο K9K':['K9K',m.note].filter(Boolean).join(' · ');

