const DATA_ch7_birth = {
  id: "ch7-birth",
  title: "Acquisition of Citizenship by Birth",
  subtitle: "Three Time Periods",
  icon: "👶",
  isLeaf: true,
  notes: {
    era: "Laxmikanth Part I, Chapter 7",
    significance: [
      "Cut-off dates of 1 July 1987 and 3 December 2004 are asked every few years",
      "Exceptions for diplomats and enemy aliens are common statements",
    ],
    features: [
      {
        key: "Period 1: 26 Jan 1950 to 30 June 1987",
        main: "Born in India in this period: citizen by birth, IRRESPECTIVE of parents' nationality",
        note: "Example: a child born in Mumbai in 1980 to foreign parents is an Indian citizen",
      },
      {
        key: "Period 2: 1 July 1987 to 2 Dec 2004",
        main: "Born in India: citizen ONLY IF EITHER parent is a citizen of India at the time of birth",
        note: "Example: a child born in 1995 to an Indian mother and a foreign father is a citizen",
      },
      {
        key: "Period 3: On or after 3 Dec 2004",
        main: "Citizen ONLY IF: BOTH parents are citizens, OR one parent is a citizen and the OTHER is NOT an illegal migrant at the time of birth",
        note: "Example: a child born in 2010 to one Indian parent and one legal foreign resident is a citizen; but not if the other parent is an illegal migrant",
      },
      {
        key: "Who Cannot Get Citizenship by Birth",
        main: "Children of FOREIGN DIPLOMATS posted in India\nChildren of ENEMY ALIENS",
        note: "Even if born in India in any period",
      },
      {
        key: "Memory Chart",
        main: "1950-1987: any birth\n1987-2004: one parent citizen\n2004 onward: both, or one + other not illegal migrant",
        note: "Mnemonic: 'Any, One, Both'",
      },
    ],
    traps: [
      {
        label: "Dates",
        lines: [
          "1 July 1987",
          "3 December 2004",
          "Born 30 June 1987 = Period 1",
          "Born 1 July 1987 = Period 2",
        ],
      },
      {
        label: "Exclusions",
        lines: ["Diplomats' children", "Enemy aliens' children"],
      },
    ],
    mainsAngle:
      "The shift from pure territorial birthright to parental links shows a policy move to control illegal migration, especially after Assam-linked debates.",
    mainsTheme: "From unrestricted birthright to parental link",
    recall: [
      "Any, One, Both",
      "1 July 1987; 3 December 2004",
      "Diplomats and enemy aliens excluded",
    ],
  },
};
