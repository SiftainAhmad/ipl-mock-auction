// The default player pool for IPL 2027, set by set in auction order.
// It follows the IPL 2027 squads after the 16 Dec 2026 auction (checked 26 Dec 2026 against
// adda247, barristery.in, Outlook, The Federal and Khel Now; Cricinfo and iplt20.com could not be read):
// every retained, traded and bought player, with their 2027 team, plus a hand-picked group of
// well-known players who went unsold, with no team. Players who retired, withdrew or did not
// register are left out; the rest of the notable unsold players wait in tools/pool-bench.json.
// Set sizes: Marquee 1 and 2 hold at most 10 players, Wicketkeeper sets 5, every other set 8.
// Edit the sets with tools/set-editor.html (see scripts/make-set-editor.mjs and scripts/apply-sets.mjs).
// Columns: name | role | base price in lakh | franchise | flags | photo
//   franchise  the 2027 team, who can retain the player or use RTM; empty for an unsold player
//   flags      O = overseas, U = uncapped
//   photo      iplt20.com team folder/player id, or espn/id; empty shows initials. IPL 2027 photos
//              are not published yet, so a player who changed teams keeps their last photo.
export const SETS = [
  [
    'marquee',
    'Marquee 1',
    `
    Virat Kohli | BAT | 200 | RCB |  | 2138/13144
    Rohit Sharma | BAT | 200 | MI |  | 1854/11326
    Suryakumar Yadav | BAT | 200 | MI |  | 1854/20861
    Shubman Gill | BAT | 200 | GT |  | 2879/65345
    Yashasvi Jaiswal | BAT | 200 | RR |  | 1558/68314
    Shreyas Iyer | BAT | 200 | PBKS |  | 2040/22014
    Abhishek Sharma | BAT | 200 | SRH |  | 1153/65346
    Hardik Pandya | AR | 200 | PBKS |  | 1854/16093
    Ravindra Jadeja | AR | 200 | RR |  | 1558/13143
    Axar Patel | AR | 200 | DC |  | 1396/17616
  `,
  ],
  [
    'marquee2',
    'Marquee 2',
    `
    Rishabh Pant | WK | 200 | DC |  | 2880/17617
    Sanju Samson | WK | 200 | CSK |  | 1622/17613
    KL Rahul | WK | 200 | DC |  | 1396/20451
    Heinrich Klaasen | WK | 200 | SRH | O | 1153/23673
    Jos Buttler | WK | 200 | GT | O | 2879/16261
    Nicholas Pooran | WK | 200 | LSG | O | 2880/23906
    Jasprit Bumrah | BOWL | 200 | MI |  | 1854/16096
    Rashid Khan | BOWL | 200 | GT | O | 2879/25242
    Pat Cummins | BOWL | 200 | SRH | O | 1153/14153
    Sunil Narine | BOWL | 200 | KKR | O | 1873/11658
  `,
  ],
  [
    'bat1',
    'Batters 1',
    `
    Tilak Varma | BAT | 200 | MI |  | 1854/69845
    Ruturaj Gaikwad | BAT | 200 | CSK |  | 1622/64377
    Sai Sudharsan | BAT | 200 | GT |  | 2879/74538
    Rinku Singh | BAT | 200 | KKR |  | 1873/33718
    Rajat Patidar | BAT | 200 | RCB |  | 2138/29333
    Tim David | BAT | 200 | RCB | O | 2138/67369
    Shimron Hetmyer | BAT | 200 | SRH | O | 1558/23713
    Will Jacks | BAT | 200 | MI | O | 1854/65551
  `,
  ],
  [
    'bowl1',
    'Bowlers 1',
    `
    Arshdeep Singh | BOWL | 200 | MI |  | 2040/67190
    Kuldeep Yadav | BOWL | 200 | LSG |  | 1396/20030
    Varun Chakaravarthy | BOWL | 200 | KKR |  | 1873/68649
    Kagiso Rabada | BOWL | 200 | GT | O | 2879/19720
    Jofra Archer | BOWL | 200 | RR | O | 1558/28503
    Wanindu Hasaranga | BOWL | 200 |  | O | 2880/26489
    Mohammed Siraj | BOWL | 200 | GT |  | 2879/44904
    Mohammed Shami | BOWL | 200 | RR |  | 2880/11458
  `,
  ],
  [
    'ar1',
    'All-rounders 1',
    `
    Ben Stokes | AR | 200 | KKR | O | espn/311158
    Cameron Green | AR | 200 | KKR | O | 1873/65397
    Marcus Stoinis | AR | 200 | PBKS | O | 2040/10925
    Shivam Dube | AR | 200 | CSK |  | 1622/63520
    Washington Sundar | AR | 200 | GT |  | 2879/20226
    Krunal Pandya | AR | 200 | RCB |  | 2138/20456
    Sam Curran | AR | 200 | LSG | O | 1558/21837
    Nitish Kumar Reddy | AR | 100 | SRH |  | 1153/74028
  `,
  ],
  [
    'wk1',
    'Wicketkeepers 1',
    `
    Ishan Kishan | WK | 200 | SRH |  | 1153/20227
    Phil Salt | WK | 200 | RCB | O | 2138/28502
    Quinton de Kock | WK | 200 | MI | O | 1854/17614
    Shai Hope | WK | 200 | SRH | O |
    Jitesh Sharma | WK | 100 | RCB |  | 2138/20033
  `,
  ],
  [
    'bat2',
    'Batters 2',
    `
    Dewald Brevis | BAT | 100 | CSK | O | 1622/75144
    Tristan Stubbs | BAT | 100 | DC | O | 1396/73364
    Riyan Parag | BAT | 100 | RR |  | 1558/65476
    Vaibhav Sooryavanshi | BAT | 30 | RR |  | 1558/83313
    David Miller | BAT | 200 | DC | O | 1396/13575
    Aiden Markram | BAT | 200 | LSG | O | 2880/27774
    Venkatesh Iyer | BAT | 200 | RCB |  | 2138/34170
    Devdutt Padikkal | BAT | 100 | RCB |  | 2138/68292
  `,
  ],
  [
    'bowl2',
    'Bowlers 2',
    `
    Yuzvendra Chahal | BOWL | 200 | PBKS |  | 2040/14621
    Trent Boult | BOWL | 200 | PBKS | O | 1854/14330
    Josh Hazlewood | BOWL | 200 | RCB | O | 2138/14327
    Bhuvneshwar Kumar | BOWL | 200 | RCB |  | 2138/12690
    Prasidh Krishna | BOWL | 200 | GT |  | 2879/59553
    Harshit Rana | BOWL | 200 | KKR |  | 1873/77153
    Matheesha Pathirana | BOWL | 200 | MI | O | 1873/72580
    Noor Ahmad | BOWL | 200 | CSK | O | 1622/71151
  `,
  ],
  [
    'ar2',
    'All-rounders 2',
    `
    Azmatullah Omarzai | AR | 100 | PBKS | O | 2040/66512
    Rachin Ravindra | AR | 200 | SRH | O | 1873/26162
    Mitch Santner | AR | 100 | MI | O | 1854/14334
    Glenn Phillips | AR | 100 | GT | O | 2879/26160
    Jason Holder | AR | 100 | GT | O | 2879/12693
    Romario Shepherd | AR | 100 | RCB | O | 2138/58377
    Jamie Overton | AR | 30 | CSK | O | 1622/10301
    Cooper Connolly | AR | 30 | PBKS | O | 2040/73472
  `,
  ],
  [
    'wk2',
    'Wicketkeepers 2',
    `
    Dhruv Jurel | WK | 100 | RR |  | 1558/71456
    Ryan Rickelton | WK | 100 | MI | O | 1854/37670
    Josh Inglis | WK | 100 | LSG | O | 2880/37709
    Finn Allen | WK | 100 | KKR | O | 1873/26170
    Tim Seifert | WK | 30 | KKR | O | 1873/20009
  `,
  ],
  [
    'bat3',
    'Batters 3',
    `
    Sherfane Rutherford | BAT | 100 | MI | O | 1854/66048
    Sarfaraz Khan | BAT | 30 | CSK |  | 1622/20224
    Naman Dhir | BAT | 30 | MI |  | 1854/79429
    Prithvi Shaw | BAT | 100 | DC |  | 1396/65301
    Rovman Powell | BAT | 100 | KKR | O | 1873/20866
    Karun Nair | BAT | 75 |  |  | 1396/16936
    Pathum Nissanka | BAT | 75 |  | O | 1396/34256
    Rahul Tripathi | BAT | 75 | KKR |  | 1873/22692
  `,
  ],
  [
    'bowl3',
    'Bowlers 3',
    `
    T Natarajan | BOWL | 200 | SRH |  | 1396/37001
    Ravi Bishnoi | BOWL | 100 | RR |  | 1558/70430
    Mayank Yadav | BOWL | 100 | LSG |  | 2880/76160
    Anrich Nortje | BOWL | 200 | GT | O | 2880/23659
    Deepak Chahar | BOWL | 200 | LSG |  | 1854/19257
    Harshal Patel | BOWL | 200 | GT |  | 1153/18000
    Khaleel Ahmed | BOWL | 200 | SRH |  | 1622/43272
    Avesh Khan | BOWL | 200 | CSK |  | 2880/20223
  `,
  ],
  [
    'ar3',
    'All-rounders 3',
    `
    Corbin Bosch | AR | 30 | MI | O | 1854/22181
    Tom Curran | AR | 200 | RCB | O | espn/550235
    Wiaan Mulder | AR | 200 |  | O |
    Mohammad Nabi | AR | 100 |  | O | espn/25913
    Deepak Hooda | AR | 75 |  |  |
    Ramandeep Singh | AR | 30 | KKR |  | 1873/65478
    Shahbaz Ahmed | AR | 30 | LSG |  | 2880/70625
    Harsh Dubey | AR | 30 | SRH |  | 1153/74025
  `,
  ],
  [
    'wk3',
    'Wicketkeepers 3',
    `
    Tom Banton | WK | 30 | GT | O | 2879/65546
    Abishek Porel | WK | 40 | SRH | U | 1396/76558
    Lhuan-dre Pretorius | WK | 30 | RR | O | 1558/81719
    Donovan Ferreira | WK | 30 | RR | O | 1558/68473
    Jordan Cox | WK | 30 | RCB | O | 2138/69894
  `,
  ],
  [
    'bat4',
    'Batters 4',
    `
    Nitish Rana | BAT | 50 | CSK | U | 1396/23460
    Manish Pandey | BAT | 30 | KKR |  | 1873/16935
    Priyansh Arya | BAT | 30 | PBKS | U | 2040/75656
    Shashank Singh | BAT | 30 | PBKS | U | 2040/34331
    Ayush Mhatre | BAT | 30 | CSK | U | 1622/86445
    Nehal Wadhera | BAT | 30 | KKR | U | 2040/68289
    Angkrish Raghuvanshi | BAT | 30 | KKR | U | 1873/76204
    Ashutosh Sharma | BAT | 30 | DC | U | 1396/67627
  `,
  ],
  [
    'bowl4',
    'Bowlers 4',
    `
    Mujeeb Ur Rahman | BOWL | 200 |  | O | espn/974109
    Shardul Thakur | BOWL | 100 | MI |  | 1854/27765
    Lungi Ngidi | BOWL | 100 | DC | O | 1396/28230
    Sandeep Sharma | BOWL | 100 | RR |  | 1558/15660
    Mukesh Kumar | BOWL | 100 | DC |  | 1396/31742
    Rahul Chahar | BOWL | 100 | CSK |  | 1622/63511
    Prince Yadav | BOWL | 30 | LSG |  | 2880/84374
    Gurnoor Brar | BOWL | 30 | PBKS |  | 2879/76164
  `,
  ],
  [
    'ar4',
    'All-rounders 4',
    `
    Paul Walter | AR | 50 | DC | OU |
    Suryansh Shedge | AR | 30 | GT |  | 2040/78777
    Dan Lawrence | AR | 200 | KKR | O |
    Jack Edwards | AR | 30 | CSK | O | 1153/65954
    Rahul Tewatia | AR | 30 | GT | U | 2879/50536
    Anukul Roy | AR | 30 | KKR | U | 1873/65841
    Prashant Veer | AR | 30 | CSK | U | 1622/82907
    Vipraj Nigam | AR | 30 | DC | U | 1396/86874
  `,
  ],
  [
    'wk4',
    'Wicketkeepers 4',
    `
    Prabhsimran Singh | WK | 30 | PBKS | U | 2040/68831
    Kartik Sharma | WK | 30 | CSK | U | 1622/87338
    Urvil Patel | WK | 30 | CSK | U | 1622/67543
    Mukul Choudhary | WK | 30 | LSG | U | 2880/79805
    Rahmanullah Gurbaz | WK | 200 |  | O |
  `,
  ],
  [
    'bat5',
    'Batters 5',
    `
    Ayush Badoni | BAT | 30 | LSG | U | 2880/68296
    Shahrukh Khan | BAT | 30 | RCB | U | 2879/27214
    Abdul Samad | BAT | 30 | LSG | U | 2880/70433
    Sameer Rizvi | BAT | 30 | DC | U | 1396/71449
    Shubham Dubey | BAT | 30 | RR | U | 1558/74047
    Mayank Agarwal | BAT | 75 |  |  |
    Devon Conway | BAT | 200 |  | O |
  `,
  ],
  [
    'bowl5',
    'Bowlers 5',
    `
    Sai Kishore | BOWL | 30 | GT |  | 2879/65783
    AM Ghazanfar | BOWL | 150 |  | O | 1854/78206
    Nathan Ellis | BOWL | 100 | SRH | O | 1622/68917
    Akash Deep | BOWL | 100 | PBKS |  | 1873/70603
    Sonny Baker | BOWL | 200 | DC | O |
    Jaydev Unadkat | BOWL | 100 | DC |  | 1153/15271
    Auqib Nabi | BOWL | 30 | DC |  | 1396/68788
    Jacob Duffy | BOWL | 30 | RCB | O | 2138/15670
  `,
  ],
  [
    'ar5',
    'All-rounders 5',
    `
    Roston Chase | AR | 75 |  | O |
    Zak Foulkes | AR | 100 |  | O | 1622/75966
    Dunith Wellalage | AR | 100 |  | O |
    Matthew Forde | AR | 125 |  | O |
    Daniel Sams | AR | 150 |  | O |
    Shreyas Gopal | AR | 30 | CSK | U | 1622/16937
    Raj Bawa | AR | 30 | MI | U | 1854/76211
    Nathan Smith | AR | 100 | CSK | O |
  `,
  ],
  [
    'wk5',
    'Wicketkeepers 5',
    `
    Sam Harper | WK | 75 |  | O |
    Salil Arora | WK | 30 | SRH | U | 1153/72140
    Tejasvi Dahiya | WK | 30 | PBKS | U | 1873/86769
    Ravi Singh | WK | 30 | SRH | U | 1558/86608
    Vishnu Vinod | WK | 30 | PBKS | U | 2040/34672
  `,
  ],
  [
    'bat6',
    'Batters 6',
    `
    Mahipal Lomror | BAT | 40 |  | U | 1854/20222
    Tawhid Hridoy | BAT | 75 |  | O |
    Bevon Jacobs | BAT | 200 |  | O |
    Sarthak Ranjan | BAT | 30 | KKR | U | 1873/60039
    Harnoor Singh | BAT | 30 | PBKS | U | 2040/76208
    Aman Rao | BAT | 30 | RR | U | 1558/87914
    Sahil Parakh | BAT | 30 | DC | U | 1396/86350
    Ashwin Hebbar | BAT | 30 | DC | U |
  `,
  ],
  [
    'bowl6',
    'Bowlers 6',
    `
    Umesh Yadav | BOWL | 100 |  |  | espn/376116
    Kyle Jamieson | BOWL | 100 | DC | O | 1396/33186
    Umran Malik | BOWL | 75 |  |  | 1873/73981
    Eshan Malinga | BOWL | 30 | SRH | O | 1153/77440
    Anshul Kamboj | BOWL | 30 | CSK |  | 1622/70442
    Tushar Deshpande | BOWL | 100 | CSK |  | 1558/44044
    Spencer Johnson | BOWL | 200 | LSG | O | 1622/66728
    Maheesh Theekshana | BOWL | 100 |  | O |
  `,
  ],
  [
    'ar6',
    'All-rounders 6',
    `
    Aman Khan | AR | 30 | PBKS | U | 1622/74139
    Daksh Kamra | AR | 30 | CSK | U | 1873/95066
    Krish Bhagat | AR | 30 | MI | U | 1854/87066
    Jayant Yadav | AR | 30 | GT |  | 2879/18001
    Dasun Shanaka | AR | 30 | RR | O | 1558/16094
    Emanjot Singh Chahal | AR | 30 | LSG | U | 1558/87006
    Manvanth Kumar | AR | 30 | RCB | U |
    Madhav Tiwari | AR | 30 | DC | U | 1396/87978
  `,
  ],
  [
    'wk6',
    'Wicketkeepers 6',
    `
    Kumar Kushagra | WK | 30 | GT | U | 2879/72805
    SDNV Prasad | WK | 30 | MI | U |
    Siddharth Joon | WK | 30 | LSG | U |
    Anuj Rawat | WK | 30 | GT | U | 2879/66837
    Hardik Tamore | WK | 30 |  | U |
  `,
  ],
  [
    'bat7',
    'Batters 7',
    `
    Akshat Raghuwanshi | BAT | 30 | LSG | U | 2880/76593
    Ravichandran Smaran | BAT | 30 | SRH | U | 1153/83039
    Aniket Verma | BAT | 30 | SRH | U | 1153/87977
    Pukhraj Mann | BAT | 30 | RR | U |
    Kodimela Himateja | BAT | 30 | RR | U |
    Rahul Kumar | BAT | 30 | MI | U |
    Uday Saharan | BAT | 30 | LSG | U |
    Abhinav Manohar | BAT | 30 |  | U |
  `,
  ],
  [
    'bowl7',
    'Bowlers 7',
    `
    Kuldeep Sen | BOWL | 75 |  |  | 1558/69043
    Blessing Muzarabani | BOWL | 75 |  | O | 1873/66839
    Reece Topley | BOWL | 75 |  | O |
    Dilshan Madushanka | BOWL | 75 |  | O | 1153/69841
    Will O'Rourke | BOWL | 200 |  | O |
    Adam Milne | BOWL | 200 |  | O | 1558/20007
    Dushmantha Chameera | BOWL | 100 | LSG | O | 1396/13294
    Gerald Coetzee | BOWL | 200 |  | O | 1153/66452
  `,
  ],
  [
    'ar7',
    'All-rounders 7',
    `
    Ramakrishna Ghosh | AR | 30 | CSK | U | 1622/78758
    Nishant Sindhu | AR | 30 | GT | U | 2879/76212
    Arshin Kulkarni | AR | 30 | LSG | U | 2880/82909
    Musheer Khan | AR | 30 | PBKS | U | 2040/79510
    Tripurana Vijay | AR | 30 | DC | U | 1396/76128
    Kanishk Chouhan | AR | 30 | RCB | U | 2138/91255
    Nikhil Chaudhary | AR | 100 | PBKS | O |
    James Coles | AR | 75 | RR | O |
  `,
  ],
  [
    'bowl8',
    'Bowlers 8',
    `
    Kwena Maphaka | BOWL | 75 |  | O | 1558/76217
    Shivam Mavi | BOWL | 75 |  |  | 1153/65553
    Brydon Carse | BOWL | 30 | SRH | O | 1153/16178
    Mahli Beardman | BOWL | 200 | DC | O |
    Richard Gleeson | BOWL | 150 | PBKS | O | 2138/27711
    Jayden Seales | BOWL | 150 |  | O |
    Shamar Joseph | BOWL | 75 | KKR | O |
    Fazalhaq Farooqi | BOWL | 200 |  | O |
  `,
  ],
  [
    'ar8',
    'All-rounders 8',
    `
    Sairaj Patil | AR | 30 | KKR | U |
    Yudhvir Singh | AR | 30 | KKR | U |
    Samant Jakhar | AR | 30 | CSK | U |
    Sukhdeep Singh Bajwa | AR | 30 | DC | U |
    Aryaman Singh | AR | 30 | DC | U |
    Vikalp Tiwari | AR | 30 | RR | U |
    Divyansh Joshi | AR | 30 | MI | U |
    Kartik Yadav | AR | 30 | MI | U |
  `,
  ],
  [
    'bowl9',
    'Bowlers 9',
    `
    Akeal Hosein | BOWL | 30 | CSK | O | 1622/24868
    Yash Thakur | BOWL | 30 | PBKS |  | 2040/65344
    Manav Suthar | BOWL | 30 | GT |  | 2879/70453
    Nuwan Thushara | BOWL | 30 | RCB | O | 2138/51461
    Ashok Sharma | BOWL | 30 | GT |  | 2879/76540
    Ben Dwarshuis | BOWL | 30 | PBKS | O | 2040/46139
    Nandre Burger | BOWL | 30 | RR | O | 1558/52827
    Ishant Sharma | BOWL | 50 |  | U | 2879/17701
  `,
  ],
  [
    'bowl10',
    'Bowlers 10',
    `
    Xavier Bartlett | BOWL | 30 | PBKS | O | 2040/55170
    Suyash Sharma | BOWL | 30 | RCB | U | 2138/80525
    Digvesh Singh Rathi | BOWL | 30 | LSG | U | 2880/86771
    Yash Dayal | BOWL | 30 | RCB | U | 2138/68716
    Rasikh Salam | BOWL | 30 | RCB | U | 2138/68859
    Vaibhav Arora | BOWL | 30 | KKR | U | 1873/72965
    Vijaykumar Vyshak | BOWL | 30 | PBKS | U | 2040/74053
    Mohsin Khan | BOWL | 30 | LSG | U | 2880/67617
  `,
  ],
  [
    'bowl11',
    'Bowlers 11',
    `
    Harpreet Brar | BOWL | 30 | PBKS | U | 2040/69782
    Kartik Tyagi | BOWL | 30 | KKR | U | 1873/66831
    Zeeshan Ansari | BOWL | 30 | DC | U | 1153/20236
    Arshad Khan | BOWL | 30 | GT | U | 2879/74055
    Manimaran Siddharth | BOWL | 30 | RR | U | 2880/69572
    Mukesh Choudhary | BOWL | 30 | CSK | U | 1622/70580
    Arjun Tendulkar | BOWL | 30 | LSG | U | 2880/68286
    Gurjapneet Singh | BOWL | 30 | CSK | U | 1622/74631
  `,
  ],
  [
    'bowl12',
    'Bowlers 12',
    `
    Akash Singh | BOWL | 30 | LSG | U | 2880/69004
    Ashwani Kumar | BOWL | 30 | MI | U | 1854/72996
    Prashant Solanki | BOWL | 30 | KKR | U | 1873/74067
    Yash Punja | BOWL | 30 | RR | U | 1558/92045
    Sushant Mishra | BOWL | 30 | RR | U | 1558/71452
    Saurabh Dubey | BOWL | 30 | KKR | U | 1873/72721
    Raghu Sharma | BOWL | 30 | MI | U | 1854/66897
    Abhinandan Singh | BOWL | 30 | RCB | U | 2138/86886
  `,
  ],
  [
    'bowl13',
    'Bowlers 13',
    `
    Brijesh Sharma | BOWL | 30 | RR | U | 1558/90896
    Vicky Ostwal | BOWL | 30 | RCB | U | 2138/76210
    Shivang Kumar | BOWL | 30 | SRH | U | 1153/90837
    Krains Fuletra | BOWL | 30 | SRH | U | 1153/88265
    Praful Hinge | BOWL | 30 | SRH | U | 1153/87731
    Nahid Rana | BOWL | 200 | RR | O |
    Taskin Ahmed | BOWL | 75 |  | O |
    Navdeep Saini | BOWL | 50 |  |  |
  `,
  ],
  [
    'bowl14',
    'Bowlers 14',
    `
    Sakib Hussain | BOWL | 30 | SRH | U | 1153/78832
    Onkar Tarmale | BOWL | 30 | KKR | U | 1153/90418
    Pratyush Kumar | BOWL | 30 | RCB | U |
    Badal Rawat | BOWL | 30 | RCB | U |
    Kartik Chadha | BOWL | 30 | PBKS | U |
    Vivek Shelar | BOWL | 30 | DC | U |
    JJ Basson | BOWL | 30 | RR | OU |
    Jhathavedh Subramanyan | BOWL | 30 | MI | U |
  `,
  ],
  [
    'ar9',
    'All-rounders 9',
    `
    Rohan Rana | AR | 30 | LSG | U |
    Md Kounain Quraishi | AR | 30 | GT | U |
    Yash Rathod | AR | 30 | GT | U |
    Lalit Yadav | AR | 30 |  | U |
  `,
  ],
  [
    'bowl15',
    'Bowlers 15',
    `
    Navpreet Singh | BOWL | 30 | MI | U |
    Bailapudi Yeswanth | BOWL | 30 | SRH | U |
    Abhilash Shetty | BOWL | 30 | SRH | U |
    Raj Limbani | BOWL | 30 | LSG | U |
    Mayank Markande | BOWL | 30 |  | U | 1854/67641
    Chetan Sakariya | BOWL | 30 |  | U |
    Kumar Kartikeya | BOWL | 30 |  | U |
    Vidwath Kaverappa | BOWL | 30 |  | U |
  `,
  ],
  [
    'bat8',
    'Batters 8',
    `
    Anmolpreet Singh | BAT | 30 |  | U |
  `,
  ],
];
