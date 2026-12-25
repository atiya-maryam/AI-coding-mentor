export type Answer = string | number | boolean;
export type Exercise = {
  id: string;
  title: string;
  topic: string;
  task: string;
  starter: string;
  name: string;
  cases: [unknown, Answer][];
  hints: [string, string][];
  solution: string;
  why: string;
};

export const exercises: Exercise[] = [
  {
    id: "even",
    title: "Spot the even numbers",
    topic: "Conditions",
    task: "Return true when the number is even and false otherwise. Remember that zero and negative numbers count too.",
    name: "isEven",
    starter: "function isEven(n) {\n  return n % 2 === 1;\n}",
    cases: [
      [4, true],
      [7, false],
      [0, true],
      [-8, true],
    ],
    hints: [
      [
        "Try dividing 4 by 2. What remainder would you expect?",
        "4 ko 2 se divide karo. Remainder kitna bachta hai?",
      ],
      [
        "The % operator gives the remainder. An even number leaves no remainder.",
        "% se remainder milta hai. Even number ka remainder zero hota hai.",
      ],
    ],
    solution: "function isEven(n) {\n  return n % 2 === 0;\n}",
    why: "Even numbers divide by 2 with a remainder of zero. The comparison returns a boolean.",
  },
  {
    id: "sum",
    title: "Add the positive values",
    topic: "Loops",
    task: "Return the sum of the positive numbers in an array. Ignore negative numbers and return zero for an empty array.",
    name: "sumPositive",
    starter:
      "function sumPositive(numbers) {\n  let total = 0;\n  for (const n of numbers) {\n    total += n;\n  }\n  return total;\n}",
    cases: [
      [[2, -1, 3], 5],
      [[-3, -7], 0],
      [[], 0],
      [[1, 0, 9], 10],
    ],
    hints: [
      [
        "Trace the running total after each value in [2, -1, 3].",
        "[2, -1, 3] ki har value ke baad total check karo.",
      ],
      [
        "Use a condition inside the loop to decide when to add n.",
        "Loop mein condition lagao jo sirf positive n ko add kare.",
      ],
    ],
    solution:
      "function sumPositive(numbers) {\n  let total = 0;\n  for (const n of numbers) {\n    if (n > 0) total += n;\n  }\n  return total;\n}",
    why: "The total starts at zero and only changes when the current value is positive.",
  },
  {
    id: "word",
    title: "Find the longest word",
    topic: "Strings",
    task: "Return the first longest word in a sentence. Handle repeated spaces and return an empty string for a blank sentence.",
    name: "longestWord",
    starter:
      'function longestWord(text) {\n  let best = "";\n  for (const word of text.split(" ")) {\n    best = word;\n  }\n  return best;\n}',
    cases: [
      ["write clean code", "write"],
      ["I  love JS", "love"],
      ["", ""],
      ["  small   changes ", "changes"],
    ],
    hints: [
      [
        "The starter keeps the last word. Which earlier word should it remember?",
        "Abhi aakhri word save hota hai. Pehle wala word kab rakhna chahiye?",
      ],
      [
        "Compare lengths. On a tie, keep the earlier word.",
        "Dono words ki length compare karo. Barabar hon to pehla word rakho.",
      ],
    ],
    solution:
      'function longestWord(text) {\n  let best = "";\n  for (const word of text.split(" ")) {\n    if (word.length > best.length) best = word;\n  }\n  return best;\n}',
    why: "The strict comparison preserves the first word on ties and skips empty pieces from extra spaces.",
  },
];

export type TestResult = { actual: string; pass: boolean; error?: string };
export type RunReport = { results: TestResult[]; error?: string };
export type RunInput = { id: string; code: string };
