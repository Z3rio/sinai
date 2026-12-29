import type { Question } from "./types";

export const saved: Question = {
  id: "saved",
  asks: "What does it mean to be saved?",
  line: "Saved from what, and what it asks of you",
  words:
    "saved salvation save grace faith works justification born again predestination chosen baptism",
  short:
    "In the Bible to be saved is to be rescued, healed or set free. Christians agree that it is God who does it, and that it is a gift. They disagree on what your own part is, on whether you can lose it, and on whether God has chosen beforehand who will have it.",
  pieces: [
    { heading: "Saved from what?" },
    {
      text: "In the Old Testament it is often quite down to earth: God saves his people from Egypt, or from an army. In the Gospels the Greek word for “save” is also the one Jesus uses to people he has healed.",
    },
    { verse: "LUK 8:48" },
    {
      terms: [
        [
          "From sin",
          "Not only from the wrong things you have done, but from the pull towards them.",
        ],
        ["From death", "Paul calls it the last enemy."],
        ["From judgement", "From standing before God with nothing but your own record."],
        ["For a new life", "One that begins now, and does not end when you die."],
      ],
    },
    {
      text: "So it is more than a ticket to heaven. The New Testament says that people have been saved (Ephesians 2:8), that they are being saved (1 Corinthians 1:18) and that they will be saved (Romans 5:9).",
    },
    { heading: "What the churches agree on" },
    {
      text: "Nobody can earn the start of it. In the early 400s Pelagius taught that people are able to live as God commands if only they want to. Augustine answered that nobody can even begin without God’s help, and the church condemned what Pelagius taught. Catholic, Orthodox and Protestant churches all say that God takes the first step.",
    },
    { verse: "TIT 3:5" },
    { heading: "Four ways to understand it" },
    {
      views: [
        {
          name: "You are declared right with God",
          held: "Martin Luther, John Calvin and the churches that follow them",
          because:
            "It is received by faith alone. God counts what Christ has done as yours, all at once, as when a judge acquits someone. Good works follow, as fruit grows on a living tree, but they are not the reason.",
          verse: "ROM 3:28",
          against:
            "The one place in the Bible that has the words “faith alone” is in the letter of James, and he says that it is not by faith alone. Protestants answer that James means a faith that is only words.",
        },
        {
          name: "You are made right with God",
          held: "the Catholic Church",
          because:
            "Grace does not only acquit you, it changes you. It is given in baptism, and grows as you work with it, in prayer, in the sacraments and in love. Catholics speak of merit, but call that a gift as well. A grave sin can break it off, and confession is the way back.",
          verse: "JAS 2:24",
          against:
            "Protestants have feared that you can never feel safe if any of it rests on you. Catholics answer that it rests on God, who does not let go of you unless you let go of him. In 1999 the Catholic Church and the Lutheran World Federation declared that on this question what they had condemned in each other in the 1500s does not fit what the other teaches today. Not all Lutherans agreed.",
        },
        {
          name: "You are healed, and grow like God",
          held: "the Orthodox churches",
          because:
            "Sin is more of an illness than a crime, and the church is a hospital. To be saved is to be healed, and to share more and more in God’s own life. They call it *theosis*.",
          verse: "2PE 1:4",
          against:
            "Western Christians often miss the guilt in this: someone who is ill does not need to be forgiven. The Orthodox answer that they pray for forgiveness all the time. They only do not start there.",
        },
        {
          name: "You are born again",
          held: "Baptists, Methodists, Pentecostals and other evangelical Christians",
          because:
            "Nobody is a Christian by birth. There comes a time when you turn round and put your trust in Christ yourself, and something new begins. John Wesley, who founded Methodism, could name the evening: the 24th of May 1738, when he felt his heart “strangely warmed”.",
          verse: "JHN 3:3",
          against:
            "Many believers have no such moment to point to, and grew into their faith without noticing when. The older churches hold that you are born again in baptism. And some who had their moment have walked away since.",
        },
      ],
    },
    {
      text: "These overlap. Most who hold the last hold the first as well, and Methodists have much of the third.",
    },
    { heading: "Does God choose?" },
    {
      text: "Paul writes that God chose his own before the world was made. Calvin, like Augustine before him, took it to mean that the choice is God’s alone, and that nobody he has chosen can be lost in the end.",
    },
    { verse: "EPH 1:4-5" },
    {
      text: "Jacob Arminius, around 1600, and later Wesley answered that God offers it to everyone, and that you can say no. The Catholic and Orthodox churches say so too. They have verses of their own.",
    },
    { verse: "1TI 2:3-4" },
    { heading: "The hard question" },
    { text: "“What about people who have never heard of Jesus?”" },
    {
      terms: [
        [
          "They must hear",
          "Acts 4:12 says that there is no other name to be saved by. So it is urgent to tell them, say many evangelicals.",
        ],
        [
          "He can reach them",
          "The Catholic Church said in 1964 that those who do not know of Christ through no fault of their own, but look for God and follow their conscience, can be saved too, and by him. C. S. Lewis thought much the same.",
        ],
        [
          "Nobody is lost",
          "Some believe that in the end everyone will be saved, and more dare to hope so. See [What is hell?](hell)",
        ],
        ["We are not told", "And many say that they do not know, and leave it to God to be just."],
      ],
    },
  ],
  take: [
    "In the Bible, being saved is being rescued, healed and set free. It begins now.",
    "All the large churches call it a gift. What they argue over is how you receive it.",
    "If someone asks whether you are saved, ask what they mean by it: a verdict, a healing, a moment or a long road.",
  ],
  attempt:
    "Once this week, do something good that nobody will ever find out about. Notice what it is like when there is nothing to earn by it.",
  read: { verse: "LUK 15:11", about: "the lost son who comes home" },
  watch: {
    id: "BG4SOVdaUfc",
    title: "Jesus Saves Even The Wicked, Pimps & Prostitutes, And Us",
    minutes: 34,
  },
  sources: [
    "Augustine, *On Nature and Grace*",
    "Martin Luther, *The Freedom of a Christian* (1520)",
    "The Council of Trent, *Decree on Justification* (1547)",
    "John Calvin, *Institutes*, book 3",
    "John Wesley, *Journal*, 24 May 1738",
    "The Second Vatican Council, *Lumen Gentium* (1964), 16",
    "Kallistos Ware, *The Orthodox Church* (1963)",
    "*Joint Declaration on the Doctrine of Justification* (1999)",
  ],
};
