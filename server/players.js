// The default player pool for IPL 2027, set by set in auction order.
// Everyone here is either kept by a franchise for 2027 or on the official auction list (iplt20.com, December 2026).
// Columns: name | role | base price in lakh | franchise | flags | photo
//   franchise  who can retain the player or use RTM: the 2027 team, or for a released player the 2026 team
//   flags      O = overseas, U = uncapped
//   photo      iplt20.com team folder/player id, or espn/id; empty shows initials
export const SETS = [
  [
    'marquee',
    'Marquee 1',
    `
    Virat Kohli | BAT | 200 | RCB |  | 2138/13144
    Rohit Sharma | BAT | 200 | MI |  | 1854/11326
    Jasprit Bumrah | BOWL | 200 | MI |  | 1854/16096
    Suryakumar Yadav | BAT | 200 | MI |  | 1854/20861
    Hardik Pandya | AR | 200 | PBKS |  | 1854/16093
    Rishabh Pant | WK | 200 | DC |  | 2880/17617
    KL Rahul | BAT | 200 | DC |  | 1396/20451
    Shubman Gill | BAT | 200 | GT |  | 2879/65345
    Yashasvi Jaiswal | BAT | 200 | RR |  | 1558/68314
    Shreyas Iyer | BAT | 200 | PBKS |  | 2040/22014
    Sanju Samson | WK | 200 | CSK |  | 1622/17613
    Ravindra Jadeja | AR | 200 | RR |  | 1558/13143
    Abhishek Sharma | BAT | 200 | SRH |  | 1153/65346
    Heinrich Klaasen | WK | 200 | SRH | O | 1153/23673
    Jos Buttler | WK | 200 | GT | O | 2879/16261
  `,
  ],
  [
    'marquee2',
    'Marquee 2',
    `
    Arshdeep Singh | BOWL | 200 | MI |  | 2040/67190
    Kuldeep Yadav | BOWL | 200 | LSG |  | 1396/20030
    Ishan Kishan | WK | 200 | SRH |  | 1153/20227
    Pat Cummins | BOWL | 200 | SRH | O | 1153/14153
    Rashid Khan | BOWL | 200 | GT | O | 2879/25242
    Sunil Narine | BOWL | 200 | KKR | O | 1873/11658
    Kagiso Rabada | BOWL | 200 | GT | O | 2879/19720
    Ben Stokes | AR | 200 |  | O | espn/311158
    Nicholas Pooran | WK | 200 | LSG | O | 2880/23906
    Trent Boult | BOWL | 200 | MI | O | 1854/14330
    Jofra Archer | BOWL | 200 | RR | O | 1558/28503
    Cameron Green | BAT | 200 | KKR | O | 1873/65397
    Josh Hazlewood | BOWL | 200 | RCB | O | 2138/14327
    Shai Hope | WK | 200 |  | O |
    Sonny Baker | BOWL | 200 |  | O |
  `,
  ],
  [
    'bat1',
    'Batters 1',
    `
    Ruturaj Gaikwad | BAT | 200 | CSK |  | 1622/64377
    Tilak Varma | BAT | 200 | MI |  | 1854/69845
    Rinku Singh | BAT | 200 | KKR |  | 1873/33718
    Rajat Patidar | BAT | 200 | RCB |  | 2138/29333
    Sai Sudharsan | BAT | 200 | GT |  | 2879/74538
    Vaibhav Sooryavanshi | BAT | 30 | RR |  | 1558/83313
    Venkatesh Iyer | BAT | 200 | RCB |  | 2138/34170
    Devdutt Padikkal | BAT | 100 | RCB |  | 2138/68292
    Phil Salt | BAT | 200 | RCB | O | 2138/28502
    Liam Livingstone | BAT | 200 | CSK | O | 1153/23875
    Marcus Stoinis | BAT | 200 | PBKS | O | 2040/10925
    David Miller | BAT | 200 | DC | O | 1396/13575
    Aiden Markram | BAT | 200 | LSG | O | 2880/27774
    Shimron Hetmyer | BAT | 200 | RR | O | 1558/23713
    Mitch Marsh | BAT | 200 | LSG | O | 2880/12612
  `,
  ],
  [
    'ar1',
    'All-rounders 1',
    `
    Axar Patel | AR | 200 | DC |  | 1396/17616
    Shivam Dube | AR | 200 | CSK |  | 1622/63520
    Riyan Parag | AR | 100 | RR |  | 1558/65476
    Krunal Pandya | AR | 200 | RCB |  | 2138/20456
    Nitish Kumar Reddy | AR | 100 | SRH |  | 1153/74028
    Washington Sundar | AR | 200 | GT |  | 2879/20226
    Marco Jansen | AR | 200 | PBKS | O | 2040/68021
    Jason Holder | AR | 100 | GT | O | 2879/12693
    Sam Curran | AR | 200 | LSG | O | 1558/21837
    Wanindu Hasaranga | AR | 200 | LSG | O | 2880/26489
    Mitch Santner | AR | 100 | MI | O | 1854/14334
    Rachin Ravindra | AR | 200 | KKR | O | 1873/26162
    Azmatullah Omarzai | AR | 100 | PBKS | O | 2040/66512
  `,
  ],
  [
    'wk1',
    'Wicketkeepers 1',
    `
    Dhruv Jurel | WK | 100 | RR |  | 1558/71456
    Jitesh Sharma | WK | 100 | RCB |  | 2138/20033
    Rahul Tripathi | WK | 75 | KKR |  | 1873/22692
    Quinton de Kock | WK | 200 | MI | O | 1854/17614
    Josh Inglis | WK | 100 | LSG | O | 2880/37709
    Ryan Rickelton | WK | 100 | MI | O | 1854/37670
    Tim Seifert | WK | 30 | KKR | O | 1873/20009
    Kusal Mendis | WK | 100 |  | O | espn/629074
    Prabhsimran Singh | WK | 30 | PBKS | U | 2040/68831
    Abishek Porel | WK | 40 | DC | U | 1396/76558
  `,
  ],
  [
    'bowl1',
    'Bowlers 1',
    `
    Mohammed Shami | BOWL | 200 | RR |  | 2880/11458
    Mohammed Siraj | BOWL | 200 | GT |  | 2879/44904
    Yuzvendra Chahal | BOWL | 200 | PBKS |  | 2040/14621
    Varun Chakaravarthy | BOWL | 200 | KKR |  | 1873/68649
    Bhuvneshwar Kumar | BOWL | 200 | RCB |  | 2138/12690
    Prasidh Krishna | BOWL | 200 | GT |  | 2879/59553
    Ravi Bishnoi | BOWL | 100 | RR |  | 1558/70430
    Harshit Rana | BOWL | 200 | KKR |  | 1873/77153
    Mayank Yadav | BOWL | 100 | LSG |  | 2880/76160
    T Natarajan | BOWL | 200 | SRH |  | 1396/37001
    Matheesha Pathirana | BOWL | 200 | KKR | O | 1873/72580
    Noor Ahmad | BOWL | 200 | CSK | O | 1622/71151
    Anrich Nortje | BOWL | 200 | LSG | O | 2880/23659
    Lungi Ngidi | BOWL | 100 | DC | O | 1396/28230
  `,
  ],
  [
    'bat2',
    'Batters 2',
    `
    Naman Dhir | BAT | 30 | MI |  | 1854/79429
    Ramandeep Singh | BAT | 30 | KKR |  | 1873/65478
    Prithvi Shaw | BAT | 100 | DC |  | 1396/65301
    Sarfaraz Khan | BAT | 30 | CSK |  | 1622/20224
    Karun Nair | BAT | 75 | DC |  | 1396/16936
    Manish Pandey | BAT | 30 | KKR |  | 1873/16935
    Tristan Stubbs | BAT | 100 | DC | O | 1396/73364
    Dewald Brevis | BAT | 100 | CSK | O | 1622/75144
    Tim David | BAT | 200 | RCB | O | 2138/67369
    Will Jacks | BAT | 200 | MI | O | 1854/65551
    Glenn Phillips | BAT | 100 | GT | O | 2879/26160
    Daryl Mitchell | BAT | 200 |  | O |
    Jake Fraser-McGurk | BAT | 200 |  | O |
    Finn Allen | BAT | 100 | KKR | O | 1873/26170
    Sherfane Rutherford | BAT | 100 | MI | O | 1854/66048
  `,
  ],
  [
    'ar2',
    'All-rounders 2',
    `
    Shahbaz Ahmed | AR | 30 | LSG |  | 2880/70625
    Deepak Hooda | AR | 75 |  |  |
    Jayant Yadav | AR | 30 | GT |  | 2879/18001
    Romario Shepherd | AR | 100 | RCB | O | 2138/58377
    Jamie Overton | AR | 30 | CSK | O | 1622/10301
    Brydon Carse | AR | 30 | SRH | O | 1153/16178
    Michael Bracewell | AR | 200 |  | O |
    Tom Curran | AR | 200 |  | O | espn/550235
    Mohammad Nabi | AR | 100 |  | O | espn/25913
    Wiaan Mulder | AR | 200 |  | O |
    Dan Lawrence | AR | 200 |  | O |
    Daniel Sams | AR | 150 |  | O |
    Corbin Bosch | AR | 30 | MI | O | 1854/22181
  `,
  ],
  [
    'wk2',
    'Wicketkeepers 2',
    `
    Connor Esterhuizen | WK | 75 | GT | O | 2879/77032
    Kumar Kushagra | WK | 30 | GT | U | 2879/72805
    Urvil Patel | WK | 30 | CSK | U | 1622/67543
    Anuj Rawat | WK | 30 | GT | U | 2879/66837
    Salil Arora | WK | 30 | SRH | U | 1153/72140
    Robin Minz | WK | 30 | MI | U | 1854/84159
    Tejasvi Dahiya | WK | 30 | KKR | U | 1873/86769
    Ruchit Ahir | WK | 30 | MI | U | 1854/87900
    Ravi Singh | WK | 30 | RR | U | 1558/86608
  `,
  ],
  [
    'bowl2',
    'Bowlers 2',
    `
    Avesh Khan | BOWL | 200 | LSG |  | 2880/20223
    Deepak Chahar | BOWL | 200 | MI |  | 1854/19257
    Khaleel Ahmed | BOWL | 200 | SRH |  | 1622/43272
    Harshal Patel | BOWL | 200 | GT |  | 1153/18000
    Shardul Thakur | BOWL | 100 | MI |  | 1854/27765
    Mukesh Kumar | BOWL | 100 | DC |  | 1396/31742
    Rahul Chahar | BOWL | 100 | CSK |  | 1622/63511
    Sandeep Sharma | BOWL | 100 | RR |  | 1558/15660
    Umesh Yadav | BOWL | 100 |  |  | espn/376116
    Maheesh Theekshana | BOWL | 100 |  | O |
    Mujeeb Ur Rahman | BOWL | 200 |  | O | espn/974109
    Fazalhaq Farooqi | BOWL | 200 |  | O |
    Gerald Coetzee | BOWL | 200 | SRH | O | 1153/66452
    Spencer Johnson | BOWL | 200 | CSK | O | 1622/66728
  `,
  ],
  [
    'bat3',
    'Batters 3',
    `
    Suryansh Shedge | BAT | 30 | GT |  | 2040/78777
    Cooper Connolly | BAT | 30 | PBKS | O | 2040/73472
    Rovman Powell | BAT | 100 | KKR | O | 1873/20866
    Pathum Nissanka | BAT | 75 | DC | O | 1396/34256
    Dasun Shanaka | BAT | 30 | RR | O | 1558/16094
    Tom Banton | BAT | 30 | GT | O | 2879/65546
    Bevon Jacobs | BAT | 200 |  | O |
    Donovan Ferreira | BAT | 30 | RR | O | 1558/68473
    Jordan Cox | BAT | 30 | RCB | O | 2138/69894
    Lhuan-dre Pretorius | BAT | 30 | RR | O | 1558/81719
    Shashank Singh | BAT | 30 | PBKS | U | 2040/34331
    Rahul Tewatia | BAT | 30 | GT | U | 2879/50536
    Ayush Badoni | BAT | 30 | LSG | U | 2880/68296
    Ashutosh Sharma | BAT | 30 | DC | U | 1396/67627
  `,
  ],
  [
    'ar3',
    'All-rounders 3',
    `
    Jack Edwards | AR | 30 | CSK | O | 1153/65954
    Keemo Paul | AR | 150 |  | O |
    David Wiese | AR | 150 |  | O |
    Matthew Forde | AR | 125 |  | O |
    Dunith Wellalage | AR | 100 |  | O |
    Zak Foulkes | AR | 100 | CSK | O | 1622/75966
    Duan Jansen | AR | 100 |  | O |
    Nathan Smith | AR | 100 |  | O |
    Dian Forrester | AR | 75 | CSK | O | 1622/82390
    Roston Chase | AR | 75 |  | O |
    Anukul Roy | AR | 30 | KKR | U | 1873/65841
    Shreyas Gopal | AR | 30 | CSK | U | 1622/16937
    Raj Bawa | AR | 30 | MI | U | 1854/76211
  `,
  ],
  [
    'bowl3',
    'Bowlers 3',
    `
    Tushar Deshpande | BOWL | 100 | RR |  | 1558/44044
    Jaydev Unadkat | BOWL | 100 | SRH |  | 1153/15271
    Akash Deep | BOWL | 100 | KKR |  | 1873/70603
    Umran Malik | BOWL | 75 | KKR |  | 1873/73981
    Anshul Kamboj | BOWL | 30 | CSK |  | 1622/70442
    Sai Kishore | BOWL | 30 | GT |  | 2879/65783
    Shivam Mavi | BOWL | 75 | SRH |  | 1153/65553
    Kyle Jamieson | BOWL | 100 | DC | O | 1396/33186
    Nathan Ellis | BOWL | 100 | SRH | O | 1622/68917
    Akeal Hosein | BOWL | 30 | CSK | O | 1622/24868
    Will O'Rourke | BOWL | 200 |  | O |
    AM Ghazanfar | BOWL | 150 | MI | O | 1854/78206
    Dushmantha Chameera | BOWL | 100 | DC | O | 1396/13294
    Adam Milne | BOWL | 200 | RR | O | 1558/20007
  `,
  ],
  [
    'bat4',
    'Batters 4',
    `
    Nehal Wadhera | BAT | 30 | PBKS | U | 2040/68289
    Priyansh Arya | BAT | 30 | PBKS | U | 2040/75656
    Angkrish Raghuvanshi | BAT | 30 | KKR | U | 1873/76204
    Abdul Samad | BAT | 30 | LSG | U | 2880/70433
    Nitish Rana | BAT | 50 | DC | U | 1396/23460
    Shahrukh Khan | BAT | 30 | GT | U | 2879/27214
    Mahipal Lomror | BAT | 40 | MI | U | 1854/20222
    Sameer Rizvi | BAT | 30 | DC | U | 1396/71449
    Kartik Sharma | BAT | 30 | CSK | U | 1622/87338
    Aniket Verma | BAT | 30 | SRH | U | 1153/87977
    Ayush Mhatre | BAT | 30 | CSK | U | 1622/86445
    Vishnu Vinod | BAT | 30 | PBKS | U | 2040/34672
    Ravichandran Smaran | BAT | 30 | SRH | U | 1153/83039
    Shubham Dubey | BAT | 30 | RR | U | 1558/74047
  `,
  ],
  [
    'ar4',
    'All-rounders 4',
    `
    Aman Khan | AR | 30 | CSK | U | 1622/74139
    Prashant Veer | AR | 30 | CSK | U | 1622/82907
    Daksh Kamra | AR | 30 | KKR | U | 1873/95066
    Krish Bhagat | AR | 30 | MI | U | 1854/87066
    Mayank Rawat | AR | 30 | MI | U | 1854/65550
    Atharva Ankolekar | AR | 30 | MI | U | 1854/72144
    Emanjot Singh Chahal | AR | 30 | RR | U | 1558/87006
    Swapnil Singh | AR | 30 | RCB | U | 2138/20729
    Mangesh Yadav | AR | 30 | RCB | U | 2138/90854
    RS Ambrish | AR | 30 | SRH | U | 1153/90360
    Manvanth Kumar | AR | 30 |  | U |
    Ajay Mandal | AR | 30 | DC | U | 1396/41417
  `,
  ],
  [
    'bowl4',
    'Bowlers 4',
    `
    Yash Thakur | BOWL | 30 | PBKS |  | 2040/65344
    Gurnoor Brar | BOWL | 30 | PBKS |  | 2879/76164
    Auqib Nabi | BOWL | 30 | DC |  | 1396/68788
    Prince Yadav | BOWL | 30 | LSG |  | 2880/84374
    Harsh Dubey | BOWL | 30 | SRH |  | 1153/74025
    Manav Suthar | BOWL | 30 | GT |  | 2879/70453
    Ashok Sharma | BOWL | 30 | GT |  | 2879/76540
    Kuldeep Sen | BOWL | 75 | RR |  | 1558/69043
    Ben Dwarshuis | BOWL | 30 | PBKS | O | 2040/46139
    Nandre Burger | BOWL | 30 | RR | O | 1558/52827
    Jacob Duffy | BOWL | 30 | RCB | O | 2138/15670
    Nuwan Thushara | BOWL | 30 | RCB | O | 2138/51461
    Reece Topley | BOWL | 75 |  | O |
    Riley Meredith | BOWL | 150 |  | O |
  `,
  ],
  [
    'bat5',
    'Batters 5',
    `
    Mukul Choudhary | BAT | 30 | LSG | U | 2880/79805
    Akshat Raghuwanshi | BAT | 30 | LSG | U | 2880/76593
    Madhav Tiwari | BAT | 30 | DC | U | 1396/87978
    Ramakrishna Ghosh | BAT | 30 | CSK | U | 1622/78758
    Nishant Sindhu | BAT | 30 | GT | U | 2879/76212
    Sarthak Ranjan | BAT | 30 | KKR | U | 1873/60039
    Arshin Kulkarni | BAT | 30 | LSG | U | 2880/82909
    Musheer Khan | BAT | 30 | PBKS | U | 2040/79510
    Harnoor Singh | BAT | 30 | PBKS | U | 2040/76208
    Aman Rao | BAT | 30 | RR | U | 1558/87914
    Sahil Parakh | BAT | 30 | DC | U | 1396/86350
    Himmat Singh | BAT | 30 | LSG | U | 2880/54303
    Danish Malewar | BAT | 30 | MI | U | 1854/87528
    Vihaan Malhotra | BAT | 30 | RCB | U | 2138/86477
  `,
  ],
  [
    'bowl5',
    'Bowlers 5',
    `
    Mahli Beardman | BOWL | 200 |  | O |
    Xavier Bartlett | BOWL | 30 | PBKS | O | 2040/55170
    Richard Gleeson | BOWL | 150 | RCB | O | 2138/27711
    Jayden Seales | BOWL | 150 |  | O |
    Ottneil Baartman | BOWL | 100 |  | O |
    Blessing Muzarabani | BOWL | 75 | KKR | O | 1873/66839
    Kwena Maphaka | BOWL | 75 | RR | O | 1558/76217
    Dilshan Madushanka | BOWL | 75 | SRH | O | 1153/69841
    Shamar Joseph | BOWL | 75 |  | O |
    Matthew Potts | BOWL | 75 |  | O |
    Eshan Malinga | BOWL | 30 | SRH | O | 1153/77440
    Rasikh Salam | BOWL | 30 | RCB | U | 2138/68859
    Yash Dayal | BOWL | 30 | RCB | U | 2138/68716
    Mohsin Khan | BOWL | 30 | LSG | U | 2880/67617
  `,
  ],
  [
    'bowl6',
    'Bowlers 6',
    `
    Suyash Sharma | BOWL | 30 | RCB | U | 2138/80525
    Vaibhav Arora | BOWL | 30 | KKR | U | 1873/72965
    Vijaykumar Vyshak | BOWL | 30 | PBKS | U | 2040/74053
    Harpreet Brar | BOWL | 30 | PBKS | U | 2040/69782
    Arshad Khan | BOWL | 30 | GT | U | 2879/74055
    Manimaran Siddharth | BOWL | 30 | RR | U | 2880/69572
    Vipraj Nigam | BOWL | 30 | DC | U | 1396/86874
    Digvesh Singh Rathi | BOWL | 30 | LSG | U | 2880/86771
    Kartik Tyagi | BOWL | 30 | KKR | U | 1873/66831
    Zeeshan Ansari | BOWL | 30 | DC | U | 1153/20236
    Ishant Sharma | BOWL | 50 | GT | U | 2879/17701
    Mayank Markande | BOWL | 30 | MI | U | 1854/67641
    Mukesh Choudhary | BOWL | 30 | CSK | U | 1622/70580
    Arjun Tendulkar | BOWL | 30 | LSG | U | 2880/68286
  `,
  ],
  [
    'bowl7',
    'Bowlers 7',
    `
    Gurjapneet Singh | BOWL | 30 | CSK | U | 1622/74631
    Akash Singh | BOWL | 30 | LSG | U | 2880/69004
    Ashwani Kumar | BOWL | 30 | MI | U | 1854/72996
    Vignesh Puthur | BOWL | 30 | RR | U | 1558/87852
    Tripurana Vijay | BOWL | 30 | DC | U | 1396/76128
    Mohit Rathee | BOWL | 30 |  | U |
    Prashant Solanki | BOWL | 30 | KKR | U | 1873/74067
    Yash Punja | BOWL | 30 | RR | U | 1558/92045
    Sushant Mishra | BOWL | 30 | RR | U | 1558/71452
    Saurabh Dubey | BOWL | 30 | KKR | U | 1873/72721
    Raghu Sharma | BOWL | 30 | MI | U | 1854/66897
    Abhinandan Singh | BOWL | 30 | RCB | U | 2138/86886
    Kuldip Yadav | BOWL | 30 | CSK | U | 1622/72756
  `,
  ],
  [
    'bowl8',
    'Bowlers 8',
    `
    Brijesh Sharma | BOWL | 30 | RR | U | 1558/90896
    Kanishk Chouhan | BOWL | 30 | RCB | U | 2138/91255
    Vicky Ostwal | BOWL | 30 | RCB | U | 2138/76210
    Shivang Kumar | BOWL | 30 | SRH | U | 1153/90837
    Krains Fuletra | BOWL | 30 | SRH | U | 1153/88265
    Praful Hinge | BOWL | 30 | SRH | U | 1153/87731
    Sakib Hussain | BOWL | 30 | SRH | U | 1153/78832
    Naman Tiwari | BOWL | 30 | LSG | U | 2880/83310
    Mohammed Izhar | BOWL | 30 | MI | U | 1854/94165
    Vishal Nishad | BOWL | 30 | PBKS | U | 2040/86859
    Satvik Deswal | BOWL | 30 | RCB | U | 2138/91380
    Amit Kumar | BOWL | 30 | SRH | U | 1153/94972
    Onkar Tarmale | BOWL | 30 | SRH | U | 1153/90418
  `,
  ],
];
