// Default player pool: IPL 2026 squads (names, roles and photo ids from iplt20.com)
// plus a few extra names from the original notebook and big names registered for the 2027 auction.
// Edit freely: everything here can also be changed per auction inside the app.

export const FRANCHISES = [
  { code: 'CSK', name: 'Chennai Super Kings', color: '#f9cd05', folder: 1622 },
  { code: 'DC', name: 'Delhi Capitals', color: '#2f74d0', folder: 1396 },
  { code: 'GT', name: 'Gujarat Titans', color: '#8fb3d9', folder: 2879 },
  { code: 'KKR', name: 'Kolkata Knight Riders', color: '#8b5cf6', folder: 1873 },
  { code: 'LSG', name: 'Lucknow Super Giants', color: '#22d3ee', folder: 2880 },
  { code: 'MI', name: 'Mumbai Indians', color: '#3b82f6', folder: 1854 },
  { code: 'PBKS', name: 'Punjab Kings', color: '#ef4444', folder: 2040 },
  { code: 'RR', name: 'Rajasthan Royals', color: '#ec4899', folder: 1558 },
  { code: 'RCB', name: 'Royal Challengers Bengaluru', color: '#dc2626', folder: 2138 },
  { code: 'SRH', name: 'Sunrisers Hyderabad', color: '#f97316', folder: 1153 },
];

const SQUADS = {
  CSK: {
    BAT: 'Dewald Brevis 75144,Ruturaj Gaikwad 64377,Ramakrishna Ghosh 78758,Aman Khan 74139,Sarfaraz Khan 20224,Ayush Mhatre 86445,Macneil Noronha 83038,Kartik Sharma 87338,Matt Short 20067,Prashant Veer 82907',
    BOWL: 'Khaleel Ahmed 43272,Rahul Chahar 63511,Mukesh Choudhary 70580,Nathan Ellis 68917,Matt Henry 18052,Akeal Hosein 24868,Spencer Johnson 66728,Anshul Kamboj 70442,Akash Madhwal 72670,Noor Ahmad 71151,Gurjapneet Singh 74631,Kuldip Yadav 72756',
    AR: 'Shivam Dube 63520,Dian Forrester 82390,Zak Foulkes 75966,Shreyas Gopal 16937,Jamie Overton 10301',
    WK: 'MS Dhoni 11318,Urvil Patel 67543,Sanju Samson 17613',
  },
  DC: {
    BAT: 'Rehan Ahmed 74536,Ben Duckett 17314,David Miller 13575,Karun Nair 16936,Sahil Parakh 86350,KL Rahul 20451,Nitish Rana 23460,Sameer Rizvi 71449,Ashutosh Sharma 67627,Prithvi Shaw 65301,Pathum Nissanka 34256,Tristan Stubbs 73364,Madhav Tiwari 87978',
    BOWL: 'Dushmantha Chameera 13294,Kyle Jamieson 33186,Mukesh Kumar 31742,Auqib Nabi 68788,T Natarajan 37001,Lungi Ngidi 28230,Vipraj Nigam 86874,Mitchell Starc 14328,Tripurana Vijay 76128,Kuldeep Yadav 20030',
    AR: 'Ajay Mandal 41417,Axar Patel 17616',
    WK: 'Abishek Porel 76558',
  },
  GT: {
    BAT: 'Tom Banton 65546,Shubman Gill 65345,Glenn Phillips 26160,Sai Sudharsan 74538,Shahrukh Khan 27214,Nishant Sindhu 76212,Rahul Tewatia 50536',
    BOWL: 'Arshad Khan 74055,Gurnoor Brar 76164,Kulwant Khejroliya 65727,Prasidh Krishna 59553,Yarra Prithviraj 66840,Kagiso Rabada 19720,Rashid Khan 25242,Sai Kishore 65783,Ashok Sharma 76540,Ishant Sharma 17701,Mohammed Siraj 44904,Manav Suthar 70453,Luke Wood 41054',
    AR: 'Jason Holder 12693,Washington Sundar 20226,Jayant Yadav 18001',
    WK: 'Jos Buttler 16261,Connor Esterhuizen 77032,Kumar Kushagra 72805,Anuj Rawat 66837',
  },
  KKR: {
    BAT: 'Finn Allen 26170,Cameron Green 65397,Daksh Kamra 95066,Manish Pandey 16935,Rovman Powell 20866,Angkrish Raghuvanshi 76204,Ajinkya Rahane 12685,Ramandeep Singh 65478,Sarthak Ranjan 60039,Rachin Ravindra 26162,Rinku Singh 33718,Rahul Tripathi 22692',
    BOWL: 'Vaibhav Arora 72965,Varun Chakaravarthy 68649,Akash Deep 70603,Saurabh Dubey 72721,Mustafizur Rahman 19402,Blessing Muzarabani 66839,Sunil Narine 11658,Matheesha Pathirana 72580,Harshit Rana 77153,Navdeep Saini 16790,Prashant Solanki 74067,Kartik Tyagi 66831,Umran Malik 73981',
    AR: 'Anukul Roy 65841',
    WK: 'Tejasvi Dahiya 86769,Tim Seifert 20009,Luvnith Sisodia 70503',
  },
  LSG: {
    BAT: 'Ayush Badoni 68296,Matthew Breetzke 32332,Mukul Choudhary 79805,Arshin Kulkarni 82909,Aiden Markram 27774,Mitch Marsh 12612,Akshat Raghuwanshi 76593,Abdul Samad 70433,Himmat Singh 54303',
    BOWL: 'Avesh Khan 20223,Mohsin Khan 67617,Anrich Nortje 23659,Digvesh Singh Rathi 86771,Mohammed Shami 11458,Manimaran Siddharth 69572,Akash Singh 69004,Arjun Tendulkar 68286,Naman Tiwari 83310,Mayank Yadav 76160,Prince Yadav 84374',
    AR: 'Wanindu Hasaranga 26489,George Linde 20680,Shahbaz Ahmed 70625',
    WK: 'Josh Inglis 37709,Rishabh Pant 17617,Nicholas Pooran 23906',
  },
  MI: {
    BAT: 'Ruchit Ahir 87900,Krish Bhagat 87066,Naman Dhir 79429,Will Jacks 65551,Mahipal Lomror 20222,Danish Malewar 87528,Robin Minz 84159,Mayank Rawat 65550,Sherfane Rutherford 66048,Rohit Sharma 11326,Tilak Varma 69845,Suryakumar Yadav 20861',
    BOWL: 'Atharva Ankolekar 72144,Trent Boult 14330,Jasprit Bumrah 16096,Deepak Chahar 19257,AM Ghazanfar 78206,Mohammed Izhar 94165,Ashwani Kumar 72996,Keshav Maharaj 16664,Mayank Markande 67641,Raghu Sharma 66897,Shardul Thakur 27765',
    AR: 'Raj Bawa 76211,Corbin Bosch 22181,Hardik Pandya 16093,Mitch Santner 14334',
    WK: 'Quinton de Kock 17614,Ryan Rickelton 37670',
  },
  PBKS: {
    BAT: 'Priyansh Arya 75656,Cooper Connolly 73472,Pravin Dubey 49784,Shreyas Iyer 22014,Musheer Khan 79510,Mitch Owen 73856,Avinash Pyla 83182,Suryansh Shedge 78777,Harnoor Singh 76208,Shashank Singh 34331,Marcus Stoinis 10925,Vishnu Vinod 34672,Nehal Wadhera 68289',
    BOWL: 'Xavier Bartlett 55170,Harpreet Brar 69782,Yuzvendra Chahal 14621,Ben Dwarshuis 46139,Lockie Ferguson 20183,Vishal Nishad 86859,Arshdeep Singh 67190,Yash Thakur 65344,Vijaykumar Vyshak 74053',
    AR: 'Azmatullah Omarzai 66512,Marco Jansen 68021',
    WK: 'Prabhsimran Singh 68831',
  },
  RR: {
    BAT: 'Shubham Dubey 74047,Donovan Ferreira 68473,Shimron Hetmyer 23713,Yashasvi Jaiswal 68314,Aman Rao 87914,Lhuan-dre Pretorius 81719,Vignesh Puthur 87852,Dasun Shanaka 16094,Ravi Singh 86608,Vaibhav Sooryavanshi 83313',
    BOWL: 'Jofra Archer 28503,Ravi Bishnoi 70430,Nandre Burger 52827,Yudhvir Singh Charak 72710,Tushar Deshpande 44044,Kwena Maphaka 76217,Adam Milne 20007,Sushant Mishra 71452,Yash Punja 92045,Kuldeep Sen 69043,Brijesh Sharma 90896,Sandeep Sharma 15660',
    AR: 'Emanjot Singh Chahal 87006,Sam Curran 21837,Riyan Parag 65476,Ravindra Jadeja 13143',
    WK: 'Dhruv Jurel 71456',
  },
  RCB: {
    BAT: 'Jacob Bethell 73907,Jordan Cox 69894,Tim David 67369,Venkatesh Iyer 34170,Virat Kohli 13144,Vihaan Malhotra 86477,Devdutt Padikkal 68292,Rajat Patidar 29333,Phil Salt 28502,Swapnil Singh 20729',
    BOWL: 'Kanishk Chouhan 91255,Rasikh Salam 68859,Yash Dayal 68716,Satvik Deswal 91380,Jacob Duffy 15670,Richard Gleeson 27711,Josh Hazlewood 14327,Vicky Ostwal 76210,Suyash Sharma 80525,Abhinandan Singh 86886,Nuwan Thushara 51461,Mangesh Yadav 90854',
    AR: 'Bhuvneshwar Kumar 12690,Krunal Pandya 20456,Romario Shepherd 58377',
    WK: 'Jitesh Sharma 20033',
  },
  SRH: {
    BAT: 'RS Ambrish 90360,Travis Head 21033,Shivang Kumar 90837,Liam Livingstone 23875,Kamindu Mendis 26488,Abhishek Sharma 65346,Ravichandran Smaran 83039,Aniket Verma 87977',
    BOWL: 'Zeeshan Ansari 20236,Gerald Coetzee 66452,Pat Cummins 14153,Eshan Malinga 77440,Harsh Dubey 74025,Krains Fuletra 88265,Praful Hinge 87731,Amit Kumar 94972,Dilshan Madushanka 69841,Shivam Mavi 65553,Harshal Patel 18000,David Payne 11256,Sakib Hussain 78832,Onkar Tarmale 90418,Jaydev Unadkat 15271',
    AR: 'Brydon Carse 16178,Jack Edwards 65954,Nitish Kumar Reddy 74028',
    WK: 'Salil Arora 72140,Ishan Kishan 20227,Heinrich Klaasen 23673',
  },
};

// Names from the original notebook that are not in any 2026 squad (no franchise, no photo).
const EXTRAS = {
  BAT: 'David Warner,Faf du Plessis,Harry Brook,Jake Fraser-McGurk,Swastik Chikara',
  AR: 'Glenn Maxwell,Andre Russell,Moeen Ali,Aaron Hardie,Manoj Bhandage,Manvanth Kumar,Darshan Nalkande',
  WK: 'Rahmanullah Gurbaz',
  BOWL: 'Mohit Sharma,Mohit Rathee',
};

// Registered for the IPL 2027 auction and not in a 2026 squad. Roles and base prices (lakh) are from
// iplt20.com/auction/2027/to-be-auctioned. The number is an ESPN photo id, given only where a real photo exists.
const REGISTERED_2027 = {
  marquee: `Ben Stokes AR 200 311158,Daryl Mitchell BAT 200,Shai Hope WK 200,Sonny Baker BOWL 200`,
  others: `Michael Bracewell AR 200,Dan Lawrence AR 200,Tom Curran AR 200 550235,Wiaan Mulder AR 200,Bevon Jacobs BAT 200,
    Will O'Rourke BOWL 200,Mahli Beardman BOWL 200,Mujeeb Ur Rahman BOWL 200 974109,Fazalhaq Farooqi BOWL 200,
    Keemo Paul AR 150,Daniel Sams AR 150,David Wiese AR 150,Jayden Seales BOWL 150,Riley Meredith BOWL 150,Matthew Forde AR 125,
    Mohammad Nabi AR 100 25913,Dunith Wellalage AR 100,Duan Jansen AR 100,Nathan Smith AR 100,Kusal Mendis WK 100 629074,
    Maheesh Theekshana BOWL 100,Ottneil Baartman BOWL 100,Umesh Yadav BOWL 100 376116,
    Roston Chase AR 75,Deepak Hooda AR 75,Shamar Joseph BOWL 75,Reece Topley BOWL 75,Matthew Potts BOWL 75`,
};
const INDIANS_2027 = new Set(['Umesh Yadav', 'Deepak Hooda']);

const OVERSEAS = new Set(`Dewald Brevis,Matt Short,Nathan Ellis,Matt Henry,Akeal Hosein,Spencer Johnson,Noor Ahmad,Dian Forrester,Zak Foulkes,Jamie Overton,Rehan Ahmed,Ben Duckett,David Miller,Pathum Nissanka,Tristan Stubbs,Dushmantha Chameera,Kyle Jamieson,Lungi Ngidi,Mitchell Starc,Tom Banton,Glenn Phillips,Kagiso Rabada,Rashid Khan,Luke Wood,Jason Holder,Jos Buttler,Connor Esterhuizen,Finn Allen,Cameron Green,Rovman Powell,Rachin Ravindra,Mustafizur Rahman,Blessing Muzarabani,Sunil Narine,Matheesha Pathirana,Tim Seifert,Matthew Breetzke,Aiden Markram,Mitch Marsh,Anrich Nortje,Wanindu Hasaranga,George Linde,Josh Inglis,Nicholas Pooran,Will Jacks,Sherfane Rutherford,Trent Boult,AM Ghazanfar,Keshav Maharaj,Corbin Bosch,Mitch Santner,Quinton de Kock,Ryan Rickelton,Cooper Connolly,Mitch Owen,Marcus Stoinis,Xavier Bartlett,Ben Dwarshuis,Lockie Ferguson,Azmatullah Omarzai,Marco Jansen,Donovan Ferreira,Shimron Hetmyer,Lhuan-dre Pretorius,Dasun Shanaka,Jofra Archer,Nandre Burger,Kwena Maphaka,Adam Milne,Sam Curran,Jacob Bethell,Jordan Cox,Tim David,Phil Salt,Jacob Duffy,Richard Gleeson,Josh Hazlewood,Nuwan Thushara,Romario Shepherd,Travis Head,Liam Livingstone,Kamindu Mendis,Gerald Coetzee,Pat Cummins,Eshan Malinga,Dilshan Madushanka,David Payne,Brydon Carse,Jack Edwards,Heinrich Klaasen,David Warner,Faf du Plessis,Harry Brook,Jake Fraser-McGurk,Glenn Maxwell,Andre Russell,Moeen Ali,Aaron Hardie,Rahmanullah Gurbaz`.split(','));

// Base price in lakhs. Anyone not listed starts at 30 L.
const MARQUEE = 'Virat Kohli,Rohit Sharma,Jasprit Bumrah,MS Dhoni,Suryakumar Yadav,Hardik Pandya,Rishabh Pant,KL Rahul,Shubman Gill,Yashasvi Jaiswal,Sanju Samson,Travis Head,Abhishek Sharma,Heinrich Klaasen,Nicholas Pooran,Jos Buttler,Rashid Khan,Pat Cummins,Mitchell Starc,Kagiso Rabada,Trent Boult,Ravindra Jadeja,Mohammed Shami,Shreyas Iyer';
const BASE_200 = 'Ruturaj Gaikwad,Arshdeep Singh,Kuldeep Yadav,Yuzvendra Chahal,Varun Chakaravarthy,Josh Hazlewood,Bhuvneshwar Kumar,Mohammed Siraj,Sunil Narine,Andre Russell,Axar Patel,Phil Salt,Ishan Kishan,Cameron Green,Marco Jansen,Mitch Marsh,Sam Curran,Jofra Archer,Tilak Varma,David Miller,David Warner,Glenn Maxwell,Marcus Stoinis,Liam Livingstone,Quinton de Kock,Prasidh Krishna,Matheesha Pathirana,Harshit Rana,Rajat Patidar,Sai Sudharsan,Rinku Singh,Aiden Markram,Wanindu Hasaranga,T Natarajan,Shivam Dube,Washington Sundar,Krunal Pandya,Venkatesh Iyer,Harshal Patel,Faf du Plessis,Anrich Nortje,Lockie Ferguson,Tim David,Will Jacks,Noor Ahmad,Deepak Chahar,Khaleel Ahmed,Avesh Khan';
const BASE_100 = 'Dewald Brevis,Tristan Stubbs,Devdutt Padikkal,Nitish Rana,Rachin Ravindra,Finn Allen,Josh Inglis,Ryan Rickelton,Jitesh Sharma,Dhruv Jurel,Riyan Parag,Shimron Hetmyer,Rovman Powell,Jacob Bethell,Romario Shepherd,Azmatullah Omarzai,Jason Holder,Nitish Kumar Reddy,Glenn Phillips,Mitch Santner,Keshav Maharaj,Shardul Thakur,Mukesh Kumar,Sandeep Sharma,Ravi Bishnoi,Rahul Chahar,Lungi Ngidi,Spencer Johnson,Nathan Ellis,Matt Henry,Kyle Jamieson,Mustafizur Rahman,Umran Malik,Mayank Yadav,Tushar Deshpande,Moeen Ali,Harry Brook,Jake Fraser-McGurk,Rahmanullah Gurbaz,Ajinkya Rahane,Prithvi Shaw,Sherfane Rutherford';

// Indians without an international cap (cheaper retention slab).
const UNCAPPED = new Set(`Ramakrishna Ghosh,Aman Khan,Ayush Mhatre,Macneil Noronha,Kartik Sharma,Prashant Veer,Mukesh Choudhary,Anshul Kamboj,Akash Madhwal,Gurjapneet Singh,Kuldip Yadav,Urvil Patel,MS Dhoni,Sahil Parakh,Sameer Rizvi,Ashutosh Sharma,Madhav Tiwari,Auqib Nabi,Vipraj Nigam,Tripurana Vijay,Ajay Mandal,Abishek Porel,Shahrukh Khan,Nishant Sindhu,Rahul Tewatia,Arshad Khan,Gurnoor Brar,Kulwant Khejroliya,Yarra Prithviraj,Ashok Sharma,Manav Suthar,Kumar Kushagra,Anuj Rawat,Daksh Kamra,Angkrish Raghuvanshi,Sarthak Ranjan,Vaibhav Arora,Saurabh Dubey,Prashant Solanki,Kartik Tyagi,Anukul Roy,Tejasvi Dahiya,Luvnith Sisodia,Ayush Badoni,Mukul Choudhary,Arshin Kulkarni,Akshat Raghuwanshi,Abdul Samad,Himmat Singh,Mohsin Khan,Digvesh Singh Rathi,Manimaran Siddharth,Akash Singh,Arjun Tendulkar,Naman Tiwari,Prince Yadav,Ruchit Ahir,Krish Bhagat,Naman Dhir,Mahipal Lomror,Danish Malewar,Robin Minz,Mayank Rawat,Atharva Ankolekar,Mohammed Izhar,Ashwani Kumar,Raghu Sharma,Raj Bawa,Priyansh Arya,Pravin Dubey,Musheer Khan,Avinash Pyla,Suryansh Shedge,Harnoor Singh,Shashank Singh,Vishnu Vinod,Nehal Wadhera,Harpreet Brar,Vishal Nishad,Yash Thakur,Vijaykumar Vyshak,Prabhsimran Singh,Shubham Dubey,Aman Rao,Vignesh Puthur,Ravi Singh,Vaibhav Sooryavanshi,Yudhvir Singh Charak,Sushant Mishra,Yash Punja,Brijesh Sharma,Emanjot Singh Chahal,Vihaan Malhotra,Swapnil Singh,Kanishk Chouhan,Rasikh Salam,Satvik Deswal,Vicky Ostwal,Suyash Sharma,Abhinandan Singh,Mangesh Yadav,RS Ambrish,Shivang Kumar,Ravichandran Smaran,Aniket Verma,Zeeshan Ansari,Krains Fuletra,Praful Hinge,Amit Kumar,Sakib Hussain,Onkar Tarmale,Salil Arora,Swastik Chikara,Manoj Bhandage,Manvanth Kumar,Darshan Nalkande,Mohit Rathee`.split(','));

export const logoUrl = (folder) => `https://www.iplt20.com/api/team-assets?pathname=${encodeURIComponent(`static/teams/${folder}/icon-dark.svg`)}&brand=ipl`;

export const DEFAULT_SETS = [
  ['marquee', 'Marquee'],
  ['bat1', 'Batters 1'], ['ar1', 'All-rounders 1'], ['wk1', 'Wicketkeepers 1'], ['bowl1', 'Bowlers 1'],
  ['bat2', 'Batters 2'], ['ar2', 'All-rounders 2'], ['wk2', 'Wicketkeepers 2'], ['bowl2', 'Bowlers 2'],
].map(([id, name]) => ({ id, name }));

export function photoUrl(folder, id) {
  const path = encodeURIComponent(`player/8903/${folder}/${id}.png`);
  return `https://www.iplt20.com/_next/image?url=${encodeURIComponent(`/api/team-assets?pathname=${path}&brand=ipl`)}&w=384&q=75`;
}

export function defaultPlayers() {
  const marquee = new Set(MARQUEE.split(','));
  const b200 = new Set(BASE_200.split(','));
  const b100 = new Set(BASE_100.split(','));
  const players = [];
  const add = (name, role, team, img) => {
    const base = marquee.has(name) || b200.has(name) ? 200 : b100.has(name) ? 100 : 30;
    const set = marquee.has(name) ? 'marquee' : role.toLowerCase() + (base >= 100 ? '1' : '2');
    players.push({
      id: `p${players.length + 1}`, name, role, team, img, base, set,
      overseas: OVERSEAS.has(name), capped: !UNCAPPED.has(name),
    });
  };
  for (const { code, folder } of FRANCHISES) {
    for (const [role, list] of Object.entries(SQUADS[code])) {
      for (const entry of list.split(',')) {
        const at = entry.lastIndexOf(' ');
        add(entry.slice(0, at), role, code, photoUrl(folder, entry.slice(at + 1)));
      }
    }
  }
  for (const [role, list] of Object.entries(EXTRAS)) {
    for (const name of list.split(',')) add(name, role, '', '');
  }
  for (const [group, list] of Object.entries(REGISTERED_2027)) {
    for (const entry of list.split(',')) {
      const [, name, role, price, photo] = entry.trim().match(/^(.+) (BAT|BOWL|AR|WK) (\d+)(?: (\d+))?$/);
      const base = Number(price);
      players.push({
        id: `p${players.length + 1}`, name, role, team: '', base,
        img: photo ? `https://a.espncdn.com/i/headshots/cricket/players/full/${photo}.png` : '',
        set: group === 'marquee' ? 'marquee' : role.toLowerCase() + (base >= 100 ? '1' : '2'),
        overseas: !INDIANS_2027.has(name), capped: true,
      });
    }
  }
  return players;
}
