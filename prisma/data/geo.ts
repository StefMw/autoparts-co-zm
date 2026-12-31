// ============================================================
// ZAMBIAN GEOGRAPHICAL SEED DATA - COMPLETE
// Country > Province > District > Town > Area (township)
//
// 10 provinces, all 116 districts (2018 reorganisation plus the
// 2021 SI No.114 realignments: Chirundu & Itezhi-Tezhi to Southern
// Province, Chama back to Eastern Province). Chambishi is a town
// in Kalulushi District, not a district. Every district is
// represented by at least one town, plus notable settlements,
// border posts and mining towns.
// Sources: GRZ provincial administration, Zambia Government
// Gazette (SI 28/2018, SI 39/2016, SI 114/2021), district council
// websites.
// NOTE: Administrators can correct/extend every record from
// Admin > Geography without a code deployment.
// ============================================================

export const PROVINCES: { name: string; code: string }[] = [
  { name: "Central Province", code: "CENTRAL" },
  { name: "Copperbelt Province", code: "COPPERBELT" },
  { name: "Eastern Province", code: "EASTERN" },
  { name: "Luapula Province", code: "LUAPULA" },
  { name: "Lusaka Province", code: "LUSAKA" },
  { name: "Muchinga Province", code: "MUCHINGA" },
  { name: "Northern Province", code: "NORTHERN" },
  { name: "North-Western Province", code: "NORTH_WESTERN" },
  { name: "Southern Province", code: "SOUTHERN" },
  { name: "Western Province", code: "WESTERN" },
];

// 11 + 10 + 15 + 12 + 6 + 8 + 12 + 11 + 15 + 16 = 116 districts
export const DISTRICTS: Record<string, string[]> = {
  CENTRAL: [
    "Chibombo", "Chisamba", "Chitambo", "Kabwe",
    "Kapiri Mposhi", "Luano", "Mkushi", "Mumbwa", "Ngabwe",
    "Serenje", "Shibuyunji",
  ],
  COPPERBELT: [
    "Chililabombwe", "Chingola", "Kalulushi", "Kitwe",
    "Luanshya", "Lufwanyama", "Masaiti", "Mpongwe", "Mufulira", "Ndola",
  ],
  EASTERN: [
    "Chadiza", "Chama", "Chasefu", "Chipangali", "Chipata",
    "Kasenengwa", "Katete", "Lumezi", "Lundazi", "Lusangazi",
    "Mambwe", "Nyimba", "Petauke", "Sinda", "Vubwi",
  ],
  LUAPULA: [
    "Chembe", "Chiengi", "Chifunabuli", "Chipili", "Kawambwa",
    "Lunga", "Mansa", "Milenge", "Mwansabombwe", "Mwense",
    "Nchelenge", "Samfya",
  ],
  LUSAKA: [
    "Chilanga", "Chongwe", "Kafue", "Luangwa", "Lusaka", "Rufunsa",
  ],
  MUCHINGA: [
    "Chinsali", "Isoka", "Kanchibiya", "Lavushimanda",
    "Mafinga", "Mpika", "Nakonde", "Shiwa Ng'andu",
  ],
  NORTHERN: [
    "Chilubi", "Kaputa", "Kasama", "Lupososhi", "Lunte", "Luwingu",
    "Mbala", "Mporokoso", "Mpulungu", "Mungwi", "Nsama", "Senga Hill",
  ],
  NORTH_WESTERN: [
    "Chavuma", "Ikelenge", "Kabompo", "Kalumbila", "Kasempa",
    "Manyinga", "Mufumbwe", "Mushindamo", "Mwinilunga", "Solwezi", "Zambezi",
  ],
  SOUTHERN: [
    "Chikankata", "Chirundu", "Choma", "Gwembe", "Itezhi-Tezhi",
    "Kalomo", "Kazungula", "Livingstone", "Mazabuka", "Monze",
    "Namwala", "Pemba", "Siavonga", "Sinazongwe", "Zimba",
  ],
  WESTERN: [
    "Kalabo", "Kaoma", "Limulunga", "Luampa", "Lukulu", "Mitete",
    "Mongu", "Mulobezi", "Mwandi", "Nalolo", "Nkeyema", "Senanga",
    "Sesheke", "Shang'ombo", "Sikongo", "Sioma",
  ],
};

export interface TownSeed {
  name: string;
  district: string; // within its province
  province: string; // province code
  aliases?: string[];
  isMajor?: boolean;
  lat?: number;
  lng?: number;
}

export const TOWNS: TownSeed[] = [
  // Lusaka Province
  { name: "Lusaka", district: "Lusaka", province: "LUSAKA", isMajor: true, aliases: ["Lsk"], lat: -15.3875, lng: 28.3228 },
  { name: "Chilanga", district: "Chilanga", province: "LUSAKA", isMajor: true, lat: -15.5189, lng: 28.3528 },
  { name: "Kafue", district: "Kafue", province: "LUSAKA", isMajor: true, lat: -15.7692, lng: 28.4406 },
  { name: "Chongwe", district: "Chongwe", province: "LUSAKA", isMajor: true, lat: -15.5667, lng: 29.3833 },
  { name: "Luangwa", district: "Luangwa", province: "LUSAKA", aliases: ["Feira"] },
  { name: "Rufunsa", district: "Rufunsa", province: "LUSAKA" },
  // Copperbelt
  { name: "Kitwe", district: "Kitwe", province: "COPPERBELT", isMajor: true, aliases: ["Kitwe-Nkana", "Nkana"], lat: -12.8024, lng: 28.2132 },
  { name: "Ndola", district: "Ndola", province: "COPPERBELT", isMajor: true, lat: -12.9681, lng: 28.6331 },
  { name: "Chingola", district: "Chingola", province: "COPPERBELT", isMajor: true, aliases: ["Nchanga"], lat: -12.5286, lng: 27.8839 },
  { name: "Mufulira", district: "Mufulira", province: "COPPERBELT", isMajor: true, lat: -12.25, lng: 28.2333 },
  { name: "Luanshya", district: "Luanshya", province: "COPPERBELT", isMajor: true, aliases: ["Roan"], lat: -13.1369, lng: 28.4164 },
  { name: "Chililabombwe", district: "Chililabombwe", province: "COPPERBELT", aliases: ["Chilila"], lat: -12.3647, lng: 27.8306 },
  { name: "Kalulushi", district: "Kalulushi", province: "COPPERBELT", isMajor: true, lat: -12.8417, lng: 28.2833 },
  { name: "Mpongwe", district: "Mpongwe", province: "COPPERBELT" },
  { name: "Masaiti", district: "Masaiti", province: "COPPERBELT" },
  { name: "Lufwanyama", district: "Lufwanyama", province: "COPPERBELT" },
  { name: "Chambishi", district: "Kalulushi", province: "COPPERBELT" },
  { name: "Kasumbalesa", district: "Chililabombwe", province: "COPPERBELT", aliases: ["Kasumbalesa Border"], lat: -12.2564, lng: 27.7601 },
  { name: "Kipushi", district: "Chililabombwe", province: "COPPERBELT", aliases: ["Kipushi Border"] },
  { name: "Mokambo", district: "Mufulira", province: "COPPERBELT", aliases: ["Mokambo Border"] },
  { name: "Chati", district: "Kalulushi", province: "COPPERBELT" },
  // Central
  { name: "Kabwe", district: "Kabwe", province: "CENTRAL", isMajor: true, aliases: ["Broken Hill"], lat: -14.4469, lng: 28.4464 },
  { name: "Kapiri Mposhi", district: "Kapiri Mposhi", province: "CENTRAL", isMajor: true, aliases: ["Kapiri"], lat: -13.9733, lng: 28.6764 },
  { name: "Mkushi", district: "Mkushi", province: "CENTRAL", isMajor: true, aliases: ["Mkushi Farm Block"], lat: -13.0247, lng: 29.3883 },
  { name: "Chibombo", district: "Chibombo", province: "CENTRAL", lat: -15.05, lng: 27.9667 },
  { name: "Chisamba", district: "Chisamba", province: "CENTRAL", lat: -14.9822, lng: 28.3692 },
  { name: "Serenje", district: "Serenje", province: "CENTRAL", lat: -13.2286, lng: 30.2167 },
  { name: "Mumbwa", district: "Mumbwa", province: "CENTRAL", lat: -14.8167, lng: 27.4667 },
  { name: "Chitambo", district: "Chitambo", province: "CENTRAL" },
  { name: "Luano", district: "Luano", province: "CENTRAL" },
  { name: "Old Mkushi", district: "Luano", province: "CENTRAL" },
  { name: "Ngabwe", district: "Ngabwe", province: "CENTRAL" },
  { name: "Shibuyunji", district: "Shibuyunji", province: "CENTRAL" },
  { name: "Nampundwe", district: "Shibuyunji", province: "CENTRAL" },
  // Southern
  { name: "Livingstone", district: "Livingstone", province: "SOUTHERN", isMajor: true, aliases: ["Vic Falls", "Maramba"], lat: -17.856, lng: 25.8572 },
  { name: "Choma", district: "Choma", province: "SOUTHERN", isMajor: true, lat: -16.8094, lng: 26.9833 },
  { name: "Mazabuka", district: "Mazabuka", province: "SOUTHERN", isMajor: true, lat: -15.8562, lng: 27.7481 },
  { name: "Monze", district: "Monze", province: "SOUTHERN", isMajor: true, lat: -16.2833, lng: 27.4833 },
  { name: "Kalomo", district: "Kalomo", province: "SOUTHERN", lat: -17.2922, lng: 26.0233 },
  { name: "Siavonga", district: "Siavonga", province: "SOUTHERN", isMajor: true, lat: -16.5381, lng: 28.7097 },
  { name: "Namwala", district: "Namwala", province: "SOUTHERN", lat: -15.75, lng: 26.4333 },
  { name: "Gwembe", district: "Gwembe", province: "SOUTHERN" },
  { name: "Sinazongwe", district: "Sinazongwe", province: "SOUTHERN" },
  { name: "Kazungula", district: "Kazungula", province: "SOUTHERN", aliases: ["Kazungula Border"], lat: -17.7872, lng: 25.9075 },
  { name: "Pemba", district: "Pemba", province: "SOUTHERN" },
  { name: "Chikankata", district: "Chikankata", province: "SOUTHERN" },
  { name: "Zimba", district: "Zimba", province: "SOUTHERN" },
  { name: "Chirundu", district: "Chirundu", province: "SOUTHERN", aliases: ["Chirundu Border"], lat: -16.0306, lng: 28.8506 },
  { name: "Itezhi-Tezhi", district: "Itezhi-Tezhi", province: "SOUTHERN", aliases: ["Itezhi Tezhi", "ITT"], lat: -15.5639, lng: 26.3842 },
  { name: "Maamba", district: "Sinazongwe", province: "SOUTHERN", isMajor: true, lat: -17.3583, lng: 27.1489 },
  { name: "Batoka", district: "Choma", province: "SOUTHERN" },
  { name: "Chisekesi", district: "Choma", province: "SOUTHERN" },
  { name: "Macha", district: "Choma", province: "SOUTHERN" },
  { name: "Magoye", district: "Mazabuka", province: "SOUTHERN" },
  { name: "Kaleya", district: "Mazabuka", province: "SOUTHERN" },
  // Northern
  { name: "Kasama", district: "Kasama", province: "NORTHERN", isMajor: true, lat: -10.2129, lng: 31.1809 },
  { name: "Mbala", district: "Mbala", province: "NORTHERN", isMajor: true, aliases: ["Abercorn"], lat: -8.8389, lng: 31.3672 },
  { name: "Mpulungu", district: "Mpulungu", province: "NORTHERN", isMajor: true, lat: -8.7619, lng: 31.1117 },
  { name: "Luwingu", district: "Luwingu", province: "NORTHERN", lat: -10.2333, lng: 30.3 },
  { name: "Mporokoso", district: "Mporokoso", province: "NORTHERN", lat: -9.4386, lng: 30.2833 },
  { name: "Mungwi", district: "Mungwi", province: "NORTHERN", lat: -9.5667, lng: 31.0 },
  { name: "Chilubi", district: "Chilubi", province: "NORTHERN", aliases: ["Chilubi Island"] },
  { name: "Kaputa", district: "Kaputa", province: "NORTHERN", lat: -9.1833, lng: 29.6 },
  { name: "Nsama", district: "Nsama", province: "NORTHERN" },
  { name: "Senga Hill", district: "Senga Hill", province: "NORTHERN", aliases: ["Senga", "Sengani"] },
  { name: "Lunte", district: "Lunte", province: "NORTHERN" },
  { name: "Lupososhi", district: "Lupososhi", province: "NORTHERN" },
  // Eastern
  { name: "Chipata", district: "Chipata", province: "EASTERN", isMajor: true, lat: -13.6333, lng: 32.65 },
  { name: "Petauke", district: "Petauke", province: "EASTERN", isMajor: true, lat: -14.3167, lng: 31.3333 },
  { name: "Katete", district: "Katete", province: "EASTERN", lat: -14.0833, lng: 32.0667 },
  { name: "Lundazi", district: "Lundazi", province: "EASTERN", lat: -12.2833, lng: 32.1833 },
  { name: "Nyimba", district: "Nyimba", province: "EASTERN" },
  { name: "Chadiza", district: "Chadiza", province: "EASTERN", lat: -14.1922, lng: 32.1933 },
  { name: "Mambwe", district: "Mambwe", province: "EASTERN", aliases: ["Jumbe", "South Luangwa"] },
  { name: "Mfuwe", district: "Mambwe", province: "EASTERN", isMajor: true, lat: -13.2607, lng: 31.7957 },
  { name: "Sinda", district: "Sinda", province: "EASTERN" },
  { name: "Vubwi", district: "Vubwi", province: "EASTERN" },
  { name: "Kasenengwa", district: "Kasenengwa", province: "EASTERN" },
  { name: "Chipangali", district: "Chipangali", province: "EASTERN" },
  { name: "Chasefu", district: "Chasefu", province: "EASTERN" },
  { name: "Lumezi", district: "Lumezi", province: "EASTERN" },
  { name: "Lusangazi", district: "Lusangazi", province: "EASTERN" },
  { name: "Kasuwa", district: "Lusangazi", province: "EASTERN", aliases: ["Msanzala"] },
  { name: "Chama", district: "Chama", province: "EASTERN" },
  { name: "Mwami", district: "Chipata", province: "EASTERN", aliases: ["Mwami Border", "Mchinji"] },
  { name: "Chanida", district: "Chipata", province: "EASTERN", aliases: ["Chanida Border"] },
  // Muchinga
  { name: "Chinsali", district: "Chinsali", province: "MUCHINGA", isMajor: true, lat: -10.5417, lng: 32.0653 },
  { name: "Mpika", district: "Mpika", province: "MUCHINGA", isMajor: true, lat: -11.8333, lng: 31.45 },
  { name: "Nakonde", district: "Nakonde", province: "MUCHINGA", isMajor: true, aliases: ["Nakonde Border", "Tunduma"], lat: -9.3447, lng: 32.7561 },
  { name: "Isoka", district: "Isoka", province: "MUCHINGA", lat: -10.1339, lng: 32.45 },
  { name: "Kanchibiya", district: "Kanchibiya", province: "MUCHINGA" },
  { name: "Lavushimanda", district: "Lavushimanda", province: "MUCHINGA" },
  { name: "Shiwa Ng'andu", district: "Shiwa Ng'andu", province: "MUCHINGA", aliases: ["Shiwangandu"] },
  { name: "Thendere", district: "Mafinga", province: "MUCHINGA", aliases: ["Mafinga"] },
  // Luapula
  { name: "Mansa", district: "Mansa", province: "LUAPULA", isMajor: true, aliases: ["Fort Rosebery"], lat: -11.1996, lng: 28.8943 },
  { name: "Samfya", district: "Samfya", province: "LUAPULA", lat: -10.3667, lng: 28.2 },
  { name: "Kawambwa", district: "Kawambwa", province: "LUAPULA", lat: -9.7886, lng: 28.8886 },
  { name: "Nchelenge", district: "Nchelenge", province: "LUAPULA", isMajor: true, lat: -9.3456, lng: 28.6389 },
  { name: "Mwense", district: "Mwense", province: "LUAPULA" },
  { name: "Milenge", district: "Milenge", province: "LUAPULA" },
  { name: "Chiengi", district: "Chiengi", province: "LUAPULA", aliases: ["Cheengi"] },
  { name: "Chifunabuli", district: "Chifunabuli", province: "LUAPULA" },
  { name: "Chipili", district: "Chipili", province: "LUAPULA" },
  { name: "Mwansabombwe", district: "Mwansabombwe", province: "LUAPULA" },
  { name: "Chembe", district: "Chembe", province: "LUAPULA", aliases: ["Chembe Border", "Mwanawasa Bridge"] },
  { name: "Lunga", district: "Lunga", province: "LUAPULA" },
  { name: "Kashikishi", district: "Nchelenge", province: "LUAPULA" },
  // North-Western
  { name: "Solwezi", district: "Solwezi", province: "NORTH_WESTERN", isMajor: true, lat: -12.1735, lng: 26.3884 },
  { name: "Kalumbila", district: "Kalumbila", province: "NORTH_WESTERN", isMajor: true, aliases: ["Trident", "Kalumbila Town"] },
  { name: "Lumwana", district: "Kalumbila", province: "NORTH_WESTERN", isMajor: true, lat: -12.2833, lng: 25.4614 },
  { name: "Kasempa", district: "Kasempa", province: "NORTH_WESTERN", lat: -13.3167, lng: 25.8667 },
  { name: "Mwinilunga", district: "Mwinilunga", province: "NORTH_WESTERN", lat: -11.7333, lng: 24.4333 },
  { name: "Zambezi", district: "Zambezi", province: "NORTH_WESTERN", lat: -13.5653, lng: 23.4167 },
  { name: "Kabompo", district: "Kabompo", province: "NORTH_WESTERN", lat: -13.5833, lng: 23.2 },
  { name: "Mufumbwe", district: "Mufumbwe", province: "NORTH_WESTERN", lat: -12.7833, lng: 24.8 },
  { name: "Mushindamo", district: "Mushindamo", province: "NORTH_WESTERN" },
  { name: "Ikelenge", district: "Ikelenge", province: "NORTH_WESTERN" },
  { name: "Kalene Hill", district: "Ikelenge", province: "NORTH_WESTERN", aliases: ["Kalene"] },
  { name: "Chavuma", district: "Chavuma", province: "NORTH_WESTERN" },
  { name: "Manyinga", district: "Manyinga", province: "NORTH_WESTERN" },
  // Western
  { name: "Mongu", district: "Mongu", province: "WESTERN", isMajor: true, lat: -15.2545, lng: 23.1322 },
  { name: "Sesheke", district: "Sesheke", province: "WESTERN", isMajor: true, aliases: ["Sesheke Border", "Wenela"], lat: -17.4767, lng: 24.2969 },
  { name: "Kaoma", district: "Kaoma", province: "WESTERN", isMajor: true, aliases: ["Mangango"], lat: -14.7833, lng: 24.8 },
  { name: "Senanga", district: "Senanga", province: "WESTERN", lat: -16.1106, lng: 23.2269 },
  { name: "Kalabo", district: "Kalabo", province: "WESTERN", lat: -14.6167, lng: 22.6833 },
  { name: "Lukulu", district: "Lukulu", province: "WESTERN", lat: -13.9833, lng: 24.2333 },
  { name: "Limulunga", district: "Limulunga", province: "WESTERN" },
  { name: "Mulobezi", district: "Mulobezi", province: "WESTERN" },
  { name: "Nalolo", district: "Nalolo", province: "WESTERN" },
  { name: "Nkeyema", district: "Nkeyema", province: "WESTERN" },
  { name: "Luampa", district: "Luampa", province: "WESTERN" },
  { name: "Mwandi", district: "Mwandi", province: "WESTERN" },
  { name: "Shang'ombo", district: "Shang'ombo", province: "WESTERN", aliases: ["Shangombo"] },
  { name: "Sikongo", district: "Sikongo", province: "WESTERN" },
  { name: "Sioma", district: "Sioma", province: "WESTERN" },
  { name: "Mitete", district: "Mitete", province: "WESTERN" },
  // Notable extra settlements, mine towns & border posts
  { name: "Kansanshi", district: "Solwezi", province: "NORTH_WESTERN", aliases: ["Kansanshi Mine"] },
  { name: "Ipusukilo", district: "Kalumbila", province: "NORTH_WESTERN" },
  { name: "Jimbe", district: "Mwinilunga", province: "NORTH_WESTERN", aliases: ["Jimbe Border"] },
  { name: "Chibuluma", district: "Kalulushi", province: "COPPERBELT", aliases: ["Chibuluma Mine"] },
  { name: "Kanyembo", district: "Chiengi", province: "LUAPULA", aliases: ["Kanyembo Border"] },
  { name: "Nsumbu", district: "Nsama", province: "NORTHERN", aliases: ["Nsumbu Township"] },
  { name: "Lealui", district: "Limulunga", province: "WESTERN", aliases: ["Lialui"] },
  { name: "Sichili", district: "Mulobezi", province: "WESTERN" },
  { name: "Mulungushi", district: "Kabwe", province: "CENTRAL" },
  { name: "Mungule", district: "Chibombo", province: "CENTRAL" },
  { name: "Chipembi", district: "Chibombo", province: "CENTRAL" },
  { name: "Shimabala", district: "Chilanga", province: "LUSAKA" },
];

export const AREAS: Record<string, string[]> = {
  Lusaka: [
    "Chilenje", "Kabwata", "Libala", "Chawama", "Kanyama", "Matero", "Mandevu",
    "Chunga", "Garden", "Chelstone", "Avondale", "Rhodes Park", "Kabulonga",
    "Woodlands", "Ibex Hill", "Fairview", "Olympia Park", "Northmead",
    "Kamwala", "Mtendere", "Lilanda", "Chazanga", "Bauleni", "Chaisa",
    "Makeni", "Vineyard", "Ngwerere", "Chibolya", "John Laing", "Zingalume",
    "Kalingalinga", "Roma", "Chamba Valley", "Chainama", "Foxdale",
    "Leopards Hill", "Airport", "Emmasdale", "Kabanana", "Kalundu",
  ],
  Kitwe: [
    "Buchi", "Kwacha", "Ndeke", "Riverside", "Parklands", "Wusakile",
    "Chimanuka", "Mindola", "Garneton", "Chati", "Mukulumpe", "Pine Park",
    "Chimwemwe", "Nkana East", "Nkana West", "Bulangililo",
  ],
  Ndola: [
    "Masala", "Northrise", "Kansenshi", "Chifubu", "Kabushi", "Twapia",
    "Hillcrest", "Kabangwe", "Ndola Central", "Dag Hammarskjold",
    "Bwana Mkubwa", "Chichele", "Mapalo", "Kaloko",
  ],
  Livingstone: ["Maramba", "Libuyu", "Dambwa", "Dambwa North", "Mwanamkwa", "Nottie Broadhurst", "Linda"],
  Chingola: ["Nchanga North", "Nchanga South", "Kabundi", "Chiwempala", "Zengamina"],
  Kabwe: ["Chowa", "Katondo", "Makalanguzu", "Railway Compound", "Natuseko", "Makululu", "Nakoli"],
  Choma: ["New Town", "Batoka", "Mochipapa"],
  Mongu: ["Imwalo", "Capelenge"],
  Kasama: ["Chilubanama", "Kasama Central"],
  Chipata: ["Kanjala", "Mchenga"],
  Mazabuka: ["Nakambala", "Steurburg"],
  Solwezi: ["Kimale", "Kapijimpanga", "Kipushi"],
  Mansa: ["Mibenge", "Mansa Central"],
  Chinsali: ["Chinsali Central"],
  Sesheke: ["Mwandi Road"],
};
