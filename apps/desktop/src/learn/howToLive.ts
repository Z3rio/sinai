import type { Question } from "./types";

export const howToLive: Question = {
  id: "how-to-live",
  asks: "How should you live your life?",
  line: "Two commandments, and what Christians have made of them",
  words: "live life good person love neighbour commandments sermon mount ethics right wrong moral",
  short:
    "Asked what matters most, Jesus gave two answers in one: love God with all you have, and love the person next to you as yourself. Christians agree on that. They differ on how literally to take the rest of what he said, and on whether a good life is something you do or something you become.",
  pieces: [
    { heading: "The short answer" },
    { verse: "MAT 22:37-39" },
    {
      text: "Neither line was new. Both come from the law of Moses, from Deuteronomy 6 and Leviticus 19. Jesus sets them side by side and says that everything else hangs on them. Some seven hundred years earlier, the prophet Micah had put it almost as briefly.",
    },
    { verse: "MIC 6:8" },
    {
      text: "Love, here, is something you do. When Jesus is asked who counts as a neighbour, he tells of a man beaten up by the road, and of the one who stopped to help: a Samaritan, from a people his listeners looked down on.",
    },
    { heading: "What comes first" },
    {
      text: "People often hear Christianity like this: behave well, and God will accept you. The Bible mostly tells it the other way round. Before the Ten Commandments give a single rule, God says what he has already done for the people he is speaking to.",
    },
    { verse: "EXO 20:2" },
    {
      text: "God sets them free first, and gives them the rules afterwards. Paul says the same of faith: you are saved by grace, as a gift, and made for good works. James adds the warning that faith without works is dead. [What does it mean to be saved?](saved)",
    },
    { verse: "EPH 2:8-10" },
    {
      text: "How those two fit together helped to split the church in the 1500s. Martin Luther held so hard to Paul that he called the letter of James “an epistle of straw”, a line he later took out. In 1999 the Catholic Church and the Lutheran World Federation signed a common answer: we are accepted by grace alone and not for any merit of ours, and that same grace calls us to do good.",
    },
    { heading: "How literally do you take it?" },
    {
      text: "Jesus’ longest answer is the Sermon on the Mount, Matthew 5 to 7. Turn the other cheek. Love your enemies. Do not worry about tomorrow. Christians have long argued over who can be expected to live like that.",
    },
    {
      views: [
        {
          name: "Do what it says",
          held: "the Anabaptists of the 1500s and their heirs, such as the Mennonites, and the Quakers",
          because:
            "The words are plain, and they are meant for everyone who follows him. So no violence, no revenge and no oaths, whatever it costs. Many of them still refuse to go to war.",
          verse: "MAT 5:44",
          against:
            "You can turn your own cheek, but the next blow may fall on someone else. Who is to stop the violent if every Christian steps aside?",
        },
        {
          name: "Rules for all, and more for some",
          held: "the Catholic Church of the Middle Ages, Thomas Aquinas among its teachers",
          because:
            "The commandments bind everyone. The hardest sayings, such as giving away all you own, are advice for those who want to go the whole way: monks and nuns.",
          verse: "MAT 19:21",
          against:
            "Luther objected that it makes ordinary life second best, while Jesus is speaking to everyone. The Catholic Church itself now stresses that every Christian is called to holiness, whatever their work.",
        },
        {
          name: "It shows you that you need help",
          held: "Martin Luther, and much of Protestantism after him",
          because:
            "Nobody lives up to it, and seeing that is part of the point: it sends you to God for mercy. Luther also told two roles apart. For yourself you give way, but as a judge or a parent you must protect others.",
          verse: "MAT 5:48",
          against:
            "It can become an excuse. Dietrich Bonhoeffer, a Lutheran himself, warned in 1937 of “cheap grace”: being forgiven without being changed. He was executed in 1945 for his part in the resistance to Hitler.",
        },
      ],
    },
    { heading: "What to do, or who to become" },
    {
      text: "There is another way to ask the question. Instead of “what must I do?”, ask “who am I turning into?” A good deal of Christian thinking starts there.",
    },
    {
      terms: [
        [
          "Augustine",
          "“Love, and do what you will.” He did not mean that anything goes. Whether you speak up or keep quiet, correct someone or let it pass, do it out of love.",
        ],
        [
          "Thomas Aquinas",
          "A good life is made of good habits, trained until they are part of you. Above them stand faith, hope and love, which only God can give.",
        ],
        [
          "The Orthodox churches",
          "The goal is *theosis*: to share in God’s own life and grow like him. Athanasius wrote in the 300s that God became man so that we might be made divine.",
        ],
      ],
    },
    {
      text: "Paul calls it the fruit of the Spirit, something that grows in a person.",
    },
    { verse: "GAL 5:22-23" },
    { heading: "“Can’t you be a good person without God?”" },
    {
      text: "Paul himself writes that people who do not have God’s law can still do what it asks, because it is written in their hearts. What Christians add is where they believe that goodness comes from, and what there is to fall back on when you fail.",
    },
    { verse: "ROM 2:14-15" },
  ],
  take: [
    "Love God, and love the person next to you. Jesus hangs everything else on those two.",
    "In the Bible God’s love comes first, and how you live is your answer to it.",
    "Aquinas thought that a good habit can be trained until it is part of you. Which one would you start with?",
  ],
  attempt:
    "Is there someone you have fallen out with? Jesus says to go and put that right before you do anything religious (Matthew 5:23–24). Take the first step this week, even if it is only a message.",
  read: { verse: "MAT 5:1", about: "the Sermon on the Mount" },
  watch: { id: "t_-rVQVcVlM", title: "What Does God Say Is Right And Wrong?", minutes: 31 },
  sources: [
    "Augustine, *Homilies on the First Epistle of John*, homily 7",
    "Athanasius, *On the Incarnation*, 54",
    "Thomas Aquinas, *Summa Theologiae*, on the virtues and on the counsels",
    "Martin Luther, *On Secular Authority* (1523), and the preface to his New Testament (1522)",
    "Dietrich Bonhoeffer, *The Cost of Discipleship* (1937)",
    "*Joint Declaration on the Doctrine of Justification* (1999), 15",
  ],
};
