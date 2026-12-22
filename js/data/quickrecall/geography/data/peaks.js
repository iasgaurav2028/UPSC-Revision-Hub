const DATA_qr_peaks = {
  id: "qr-highest-peaks",
  title: "Highest Peaks of India's 8 Key Ranges",
  subtitle: "Peak, Height and Location at a Glance",
  icon: "⛰",
  isLeaf: true,
  notes: {
    era: "Quick Recall: Geography",
    significance: [
      "Match-the-peak and 'which is NOT correctly matched' questions appear regularly in Prelims",
      "The Vindhya/Satpura peak swap is a deliberate trap in exams",
      "Height order across ranges is a common statement question",
    ],
    features: [
      {
        key: "MASTER CHART: 8 Key Ranges",
        main: "1. WESTERN GHATS: ANAMUDI: 2,695 m (8,842 ft): Kerala\n2. EASTERN GHATS: JINDHAGADA: 1,690 m (5,545 ft): Andhra Pradesh\n3. ARAVALLI: GURU SHIKHAR: 1,722 m (5,650 ft): Mount Abu, Rajasthan\n4. VINDHYA: SADBHAVANA SHIKHAR: 752 m (2,467 ft)\n5. SATPURA: DHUPGARH (Dhoopgarh): 1,352 m (4,436 ft): Pachmarhi, Madhya Pradesh\n6. GREATER HIMALAYA (Himadri): EVEREST: 8,849 m (29,032 ft): Nepal-Tibet (China) border\n7. PIR PANJAL: INDRASAN: 6,221 m (20,410 ft): Kullu, Himachal Pradesh\n8. PATKAI / PURVANCHAL: MOUNT SARAMATI: 3,826 m (12,552 ft): Nagaland",
        note: "",
      },
      {
        key: "Western Ghats: Anamudi",
        main: "2,695 m (8,842 ft); in KERALA\nHighest peak of PENINSULAR India (south of the Himalaya)",
        note: "Mnemonic: 'A for Anamudi, A for Aggregate highest in the south'",
      },
      {
        key: "Eastern Ghats: Jindhagada",
        main: "1,690 m (5,545 ft); in ANDHRA PRADESH\nOften forgotten in revision; Eastern Ghats are lower than the Western Ghats",
        note: "Some books give about 1,680 m (5,512 ft) (also called Arma Konda); the video shows 1,690 m (5,545 ft)",
      },
      {
        key: "Aravalli: Guru Shikhar",
        main: "1,722 m (5,650 ft); at MOUNT ABU, Sirohi district, RAJASTHAN\nAravalli = ANCIENT FOLD MOUNTAINS running from Delhi/Haryana through Rajasthan",
        note: "West Banas valley is near the peak",
      },
      {
        key: "Vindhya: Sadbhavana Shikhar",
        main: "752 m (2,467 ft); shown on the NARMADA river side of central India\nLowest of the eight highest peaks",
        note: "Do NOT confuse with Dhupgarh",
      },
      {
        key: "Satpura: Dhupgarh",
        main: "Highest peak of the SATPURA range and of MADHYA PRADESH, near PACHMARHI in the Mahadeo Hills\nSatpura lies SOUTH of the Narmada",
        note: "[Added] Satpura is a HORST (block mountain); Vindhya and Satpura both flank the Narmada",
      },
      {
        key: "COMMON MISTAKE (shown in the video)",
        main: "WRONG: Vindhya = Dhupgarh, Satpura = Sadbhavana Shikhar\nRIGHT: Vindhya = SADBHAVANA SHIKHAR; Satpura = DHUPGARH",
        note: "Mnemonic: 'V-S, S-D' = Vindhya-Sadbhavana, Satpura-Dhupgarh",
      },
      {
        key: "Greater Himalaya (Himadri): Everest",
        main: "8,849 m (29,032 ft); WORLD'S HIGHEST; on the NEPAL-TIBET (China) border\nThe Himalaya runs in parallel ranges: Greater (Himadri), Lesser (Himachal), Shiwalik",
        note: "[Added] Everest is NOT in India. Highest in India: KANCHENJUNGA, 8,586 m (Sikkim-Nepal border)",
      },
      {
        key: "Pir Panjal: Indrasan",
        main: "6,221 m (20,410 ft); in KULLU, HIMACHAL PRADESH\nPir Panjal is a range of the Lesser Himalaya side; Deo Tibba is nearby",
        note: "[Added] Deo Tibba is about 6,001 m (19,688 ft)",
      },
      {
        key: "Patkai / Purvanchal: Mount Saramati",
        main: "3,826 m (12,552 ft); in NAGALAND (Kiphire district) on the Indo-Myanmar border; Thanamir village is the nearby village\nPurvanchal = Patkai, Naga, Manipur and Mizo hills of the North-East",
        note: "Some sources give about 3,841 m (12,602 ft); the video shows 3,826 m (12,552 ft)",
      },
      {
        key: "Height Ladder (highest first)",
        main: "Everest 8,849 m (29,032 ft) > Indrasan 6,221 m (20,410 ft) > Saramati 3,826 m (12,552 ft) > Anamudi 2,695 m (8,842 ft) > Guru Shikhar 1,722 m (5,650 ft) > Jindhagada 1,690 m (5,545 ft) > Dhupgarh 1,352 m (4,436 ft) > Sadbhavana Shikhar 752 m (2,467 ft)",
        note: "Himalaya and North-East are far higher than the Peninsula",
      },
      {
        key: "[Added] Other Peaks to Know",
        main: "India's highest: KANCHENJUNGA 8,586 m (3rd highest in the world)\nHighest ENTIRELY within India: NANDA DEVI 7,816 m (Uttarakhand)\nHighest in the Karakoram under Indian control: SASER KANGRI I 7,672 m (Ladakh)\nHighest in the Nilgiris: DODDABETTA 2,637 m (Tamil Nadu)\nHighest in Peninsular India: Anamudi",
        note: "Verify these figures in your reference book before exams",
      },
    ],
    traps: [
      {
        label: "Do Not Confuse",
        lines: [
          "Vindhya = Sadbhavana Shikhar, Satpura = Dhupgarh",
          "Everest is not in India",
          "Anamudi is Western Ghats, not Eastern Ghats",
          "Guru Shikhar is in Rajasthan, not Gujarat",
        ],
      },
      {
        label: "Heights",
        lines: [
          "Lowest: Sadbhavana Shikhar 752 m (2,467 ft)",
          "Peninsular highest: Anamudi 2,695 m (8,842 ft)",
          "Himalaya: Everest 8,849 m (29,032 ft)",
          "NE: Saramati 3,826 m (12,552 ft)",
        ],
      },
    ],
    mainsAngle:
      "The highest peaks show the geological contrast between young Himalayan fold mountains and ancient peninsular blocks. The peninsular peaks are old and worn down, while the Himalaya and the North-East are still rising and far higher.",
    mainsTheme: "Young, high Himalaya versus ancient, lower peninsular ranges",
    recall: [
      "Western Ghats: Anamudi 2,695 m (8,842 ft)",
      "Eastern Ghats: Jindhagada 1,690 m (5,545 ft)",
      "Aravalli: Guru Shikhar 1,722 m (5,650 ft)",
      "Vindhya: Sadbhavana Shikhar 752 m (2,467 ft)",
      "Satpura: Dhupgarh 1,352 m (4,436 ft)",
      "Greater Himalaya: Everest 8,849 m (not in India)",
      "Pir Panjal: Indrasan 6,221 m (20,410 ft)",
      "Patkai: Saramati 3,826 m (12,552 ft)",
    ],
  },
};
