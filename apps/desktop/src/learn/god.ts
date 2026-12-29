import type { Question } from "./types";

export const god: Question = {
  id: "god",
  asks: "Does God exist?",
  line: "The arguments for and against",
  words: "god exist real proof evidence atheist atheism faith believe creator",
  short:
    "No argument has ever convinced everyone, and the Bible hardly offers one: it opens with God already there. Philosophers have argued about it since Plato all the same. These are some of the best known reasons, on both sides.",
  pieces: [
    { heading: "Where the Bible starts" },
    { text: "The first line of the Bible takes it for granted that there is a God." },
    { verse: "GEN 1:1" },
    {
      text: "Paul comes closest to an argument. God’s power, he writes, can be seen from what has been made, clearly enough that nobody has an excuse.",
    },
    { verse: "ROM 1:20" },
    {
      text: "Christians disagree on how far thinking alone can take you. The Catholic Church teaches that reason by itself can know that there is a God. Karl Barth, one of the great Protestant thinkers of the 1900s, said no: we know God only because he makes himself known.",
    },
    { heading: "Reasons to believe it" },
    {
      views: [
        {
          name: "Something must be behind it all",
          held: "Thomas Aquinas in the 1200s, and William Lane Craig today",
          because:
            "Things have causes. Follow the causes back, and there must be a first one that nothing else caused. Aquinas was not thinking of a first moment long ago: he meant what keeps everything in being now. Craig does mean a beginning, and points to the Big Bang.",
          verse: "HEB 3:4",
          against:
            "Bertrand Russell asked why the world itself could not be the one thing without a cause. And a first cause need not be someone who knows you or loves you, so even if the argument works, it stops far short of the God of the Bible.",
        },
        {
          name: "It looks as if it was meant",
          held: "William Paley, who wrote about it in 1802, and in a newer form John Polkinghorne, a physicist who became a priest",
          because:
            "Paley compared living things to a watch: where there is a design, there is someone who designed it. Darwin then found another way for living things to come to fit their world. Today the argument is about the laws of nature. Many physicists think that, had a few of their numbers been slightly different, there would have been no stars, and nobody to look at them.",
          verse: "ISA 40:26",
          against:
            "If there are countless universes, one like ours was bound to turn up, and we could only ever find ourselves in that one. Others say that nobody can tell how unlikely those numbers are, since we have only one universe to look at.",
        },
        {
          name: "Some things are really wrong",
          held: "C. S. Lewis, and in his own way Immanuel Kant",
          because:
            "When we call cruelty wrong, we do not only mean that we dislike it. We mean that it is wrong whatever anyone thinks. Lewis asked where such a law comes from, if there is nobody behind it. Kant went another way: reason itself tells us what is right, but only God could see to it that goodness and happiness meet in the end.",
          verse: "ROM 2:15",
          against:
            "Our sense of right and wrong may have grown because groups that had it did better than groups without. And an old puzzle, which goes back to Plato, asks whether a thing is good because God wants it, or whether he wants it because it is good. If the second, then goodness does not need him.",
        },
        {
          name: "People meet him",
          held: "countless ordinary believers, and defended by the philosopher William Alston",
          because:
            "Most believers did not argue their way to God. They tell of being met: in prayer, in trouble, in a church or a wood. We trust what we see and hear unless there is a reason not to. Alston argued that it can be just as reasonable to trust this.",
          verse: "ACT 17:27",
          against:
            "People of different religions have such experiences and draw different conclusions from them, and the mind can produce a great deal by itself. There are also people who search honestly for years and never have such a meeting.",
        },
      ],
    },
    { heading: "Reasons to doubt it" },
    {
      terms: [
        [
          "Suffering",
          "If God is good and can do anything, why is the world like this? For many it is the heaviest reason of all, and it has a page of its own: [Why does God allow suffering?](suffering)",
        ],
        [
          "Silence",
          "If God wants to be known, why is he so hard to find? The philosopher J. L. Schellenberg argues that a loving God would not leave anyone who is willing to believe without enough to go on. Believers answer that he may have reasons to wait, or that people can be near him without knowing it.",
        ],
        [
          "No need",
          "Lightning and illness once seemed to need God. Now we can explain them without him. Believers say that God was never meant as an explanation of that kind. For them he is the reason that there is a world at all.",
        ],
      ],
    },
    { heading: "“If you can’t prove it, why believe it?”" },
    {
      text: "In 1877 W. K. Clifford wrote that it is always wrong to believe anything on too little evidence. William James answered him: some questions will not wait. If you demand proof before you trust anyone, you will never have a friend. Those who side with Clifford reply that wanting something to be true does not make it so.",
    },
    {
      text: "Blaise Pascal, a mathematician of the 1600s, thought that reason cannot decide it, and that you have to live one way or the other all the same. To someone who wanted to believe and could not, his advice was to begin by living as believers do.",
    },
    {
      text: "In the Bible, faith is closer to trust than to being certain. A father who brings his sick son to Jesus says how little of it he has, and he is helped.",
    },
    { verse: "MRK 9:24" },
  ],
  take: [
    "None of these arguments has settled it for everyone, on either side. Some of them may still weigh with you.",
    "A first cause is not yet the God of the Bible. Christians say that you see who he is in Jesus.",
    "The father in Mark 9 told Jesus how little faith he had, and he was helped all the same.",
  ],
  attempt:
    "Which reason on this page weighs most with you, for or against? Write it down in two sentences. Then ask someone who thinks otherwise what weighs most with them, and only listen.",
  read: { verse: "ACT 17:22", about: "Paul among the thinkers of Athens" },
  watch: { id: "MeoO9q0sfkc", title: "How Much Evidence For God Do You Need?", minutes: 28 },
  sources: [
    "Thomas Aquinas, *Summa Theologiae*, part 1, question 2",
    "Blaise Pascal, *Pensées* (1670)",
    "William Paley, *Natural Theology* (1802)",
    "W. K. Clifford, “The Ethics of Belief” (1877)",
    "William James, “The Will to Believe” (1896)",
    "Bertrand Russell, “Why I Am Not a Christian” (1927)",
    "C. S. Lewis, *Mere Christianity* (1952)",
    "William P. Alston, *Perceiving God* (1991)",
    "J. L. Schellenberg, *Divine Hiddenness and Human Reason* (1993)",
  ],
};
