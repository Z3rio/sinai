import type { Question } from "./types";

export const bible: Question = {
  id: "bible",
  asks: "Can you trust the Bible?",
  line: "How it came to us, and what people mean when they call it true",
  words:
    "bible trust true reliable manuscripts copies errors contradictions inspired inerrant history slavery archaeology",
  short:
    "That depends on what you want to trust it for. The text has come down to us well, and finds in the ground have confirmed parts of its history. Other parts are disputed, and much of what matters most cannot be checked at all. Christians who call the Bible true do not all mean the same thing by it, either.",
  pieces: [
    { heading: "Is it what they wrote?" },
    {
      text: "Not one original has survived, of any book in it. We have copies of copies. That is normal for books so old, but the number of copies is not: more than five thousand Greek manuscripts of the New Testament, in whole or in part, the oldest scraps probably from the 100s.",
    },
    {
      text: "Compare them, and you find hundreds of thousands of differences. Most are spelling, word order and slips of the pen, and few change the meaning. Some do matter. The end of the Gospel of Mark, from 16:9 on, and the story in John 8 of the woman caught in adultery are missing from the oldest copies, and most newer Bibles say so. Bart Ehrman, who has written a whole book about such changes and is no longer a believer, grants that the central Christian beliefs do not hang on them.",
    },
    {
      text: "For the Old Testament the test came in 1947, when the first of the Dead Sea Scrolls were found. Until then the oldest complete copies in Hebrew were from around the year 1000. The scrolls were about a thousand years older. The great scroll of Isaiah has, for the most part, the text that was known already. Some of the others differ more.",
    },
    { heading: "Did it happen?" },
    {
      terms: [
        [
          "Confirmed",
          "Kings such as Omri, Ahab and Hezekiah are named in the records of their enemies. A stone from the 800s before Christ speaks of the “house of David”, and another, found in 1961, names Pontius Pilate.",
        ],
        [
          "Disputed",
          "No record from Egypt at the time tells of Israel’s flight, and what has been dug up at Jericho is hard to fit with the book of Joshua. Some scholars conclude that it did not happen that way. Others answer that a people on the move leaves few traces.",
        ],
        [
          "Out of reach",
          "No find will ever tell us whether God spoke to Moses, or whether Jesus walked on the water.",
        ],
      ],
    },
    { heading: "What people mean by “true”" },
    {
      views: [
        {
          name: "Without error in everything it says",
          held: "many evangelical Christians, who put it in writing in Chicago in 1978, and some Catholics",
          because:
            "If God stands behind it, and God does not lie, then it holds in everything, history and nature too, once you have understood what each writer meant to say.",
          verse: "2TI 3:16",
          against:
            "The verse says that Scripture comes from God’s breath and is useful, but not that it has no mistakes. The Gospels differ on details, and so do Kings and Chronicles. Defenders think that most such differences can be explained, and they are speaking of the text as it was first written.",
        },
        {
          name: "True in what it is there to teach",
          held: "many Catholics, who read their latest council so, and many Protestant and Orthodox Christians",
          because:
            "God speaks through human writers, in their language and with their picture of the world. That council, the Second Vatican Council, said in 1965 that it teaches without error the truth that God wanted there for our salvation. It is not a book of science. Augustine warned already in the 400s that Christians make fools of themselves when they use it as one.",
          verse: "JHN 20:31",
          against:
            "Who decides what belongs to our salvation and what does not? Stricter readers fear that the line moves whenever something becomes awkward. Doubters say the same, and call it a way out.",
        },
        {
          name: "Human words through which God speaks",
          held: "many liberal Protestants, and in his own way Karl Barth",
          because:
            "It was written by people who bore witness to God, and like all witnesses they could be mistaken. For Barth, the Bible becomes God’s word when God speaks to someone through it. A copy lying on a shelf is not that yet.",
          verse: "HEB 4:12",
          against:
            "If any line of it can be mistaken, it is easy to hear only what you think already. And Jesus seems to lean harder on it than that: when he is tempted, he answers each time with what is written.",
        },
      ],
    },
    { heading: "“What about slavery, and the wars?”" },
    {
      text: "The Old Testament has rules for owning slaves, and in the book of Joshua whole cities are killed at God’s command. Christians have tried to explain this in several ways.",
    },
    {
      terms: [
        [
          "It is on the way",
          "God takes people where they are and leads them on. The same Bible says that everyone is made in God’s image, and that in Christ there is neither slave nor free.",
        ],
        [
          "The stories exaggerate",
          "Tales of victory in those days exaggerated, and the peoples who are said to be wiped out are still there in the book of Judges.",
        ],
        [
          "It was a judgement",
          "God has the right to judge a people, as in the flood. It was for that time only, and gives nobody leave to do it again.",
        ],
        [
          "They misunderstood him",
          "The writers thought that God wanted it. Jesus, who told his followers to love their enemies, shows that he did not.",
        ],
      ],
    },
    {
      text: "In America people used the Bible to defend slavery, and others used it to end it. Asked how to tell a good reading from a bad one, most Christians would say that the rest of the Bible is to be read in the light of Jesus.",
    },
    { verse: "HEB 1:1-2" },
  ],
  take: [
    "The New Testament we read is, as far as anyone can check, close to what was written. The Old can be checked back to a century or two before Christ.",
    "It matters whether you are reading a poem, a law, a letter or a story. Find that out first, and then ask if it is true.",
    "Two Christians who both call the Bible true may mean quite different things by it.",
  ],
  attempt:
    "Read one book of the Bible from beginning to end in one sitting. Take Philemon: it is a letter about a slave and his master, and it fits on a page. What is Paul asking for, and what does he leave unsaid?",
  read: { verse: "PHM 1:1", about: "the letter about a slave" },
  watch: {
    id: "7hajlP_K8js",
    title: "Student Says Only Original Greek Texts Are Legitimate?",
    minutes: 36,
  },
  sources: [
    "Augustine, *The Literal Meaning of Genesis*, book 1",
    "Karl Barth, *Church Dogmatics*, volume 1",
    "The Second Vatican Council, *Dei Verbum* (1965), 11 and 12",
    "*The Chicago Statement on Biblical Inerrancy* (1978)",
    "Israel Finkelstein and Neil Asher Silberman, *The Bible Unearthed* (2001)",
    "K. A. Kitchen, *On the Reliability of the Old Testament* (2003)",
    "Bruce M. Metzger and Bart D. Ehrman, *The Text of the New Testament* (2005)",
    "Bart D. Ehrman, *Misquoting Jesus* (2005)",
  ],
};
