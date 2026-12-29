import type { Question } from "./types";

export const death: Question = {
  id: "death",
  asks: "What happens when you die?",
  line: "Where the dead are now, and what Christians wait for",
  words: "death die dead heaven afterlife soul purgatory resurrection life after eternal",
  short:
    "Many think that the Christian hope is for souls to go to heaven. The New Testament hopes for more: that the dead will be raised, and the world made new. What happens in between, from your death until that day, it says little about, and Christians do not agree on it.",
  pieces: [
    { heading: "An idea that grew" },
    {
      text: "In most of the Old Testament the dead are simply dead. They go down to Sheol, good and bad alike, and it is quiet there.",
    },
    { verse: "ECC 9:5" },
    { text: "Late in the Old Testament something else breaks through, most clearly in Daniel." },
    { verse: "DAN 12:2" },
    {
      text: "By the time of Jesus the Jews were divided over it. The Pharisees believed that the dead would rise, and the Sadducees did not. In Mark 12 the Sadducees try to make the idea look foolish, and Jesus takes the other side.",
    },
    { heading: "What the New Testament hopes for" },
    {
      text: "Not that we will be rid of the body, but that it will be raised and changed. Paul compares it to a seed: what comes up is not the same as what was put in the ground, and yet it comes from it.",
    },
    { verse: "1CO 15:42-44" },
    {
      text: "And the Bible’s last picture is not of people going up to heaven. It is of a city coming down from there, and of God living among people.",
    },
    { verse: "REV 21:2-3" },
    { heading: "And until then?" },
    {
      views: [
        {
          name: "With God at once",
          held: "John Calvin and most Protestants",
          because:
            "Paul writes that he would rather leave the body and be at home with the Lord, and Jesus promises the man crucified beside him that they will be together that very day. The soul is with God, and the body follows when the dead are raised.",
          verse: "LUK 23:43",
          against:
            "If the dead are happy with God already, why does the New Testament make so much of the day they rise? Some also read the verse another way. The oldest Greek copies have hardly any punctuation, so “today” could belong to “I tell you”.",
        },
        {
          name: "First made ready",
          held: "the Catholic Church",
          because:
            "Most of us die neither wicked nor finished. Purgatory is not a second chance, nor a smaller hell. It is the last cleansing of people who are already saved, and the living can help them with their prayers. Those who need no cleansing are with God at once.",
          verse: "1CO 3:15",
          against:
            "Protestants object that the Bible does not teach it, and that Christ has already done what was needed. The clearest text about praying for the dead, in 2 Maccabees, stands in a book that they do not count as part of the Bible. The Orthodox pray for the dead too, but do not accept purgatory as the Catholic Church teaches it.",
        },
        {
          name: "Asleep until the last day",
          held: "Seventh-day Adventists, and at times Martin Luther",
          because:
            "The Bible often calls death a sleep. The dead know nothing until they are woken, and to them it is as if no time had passed. Adventists add that we do not have a soul that can live on by itself: a person is one whole.",
          verse: "1TH 4:13-14",
          against:
            "“Sleep” may only be a gentle word for dying, as it is in many languages. And in some places in the Bible the dead are awake: Moses, long dead, talks with Jesus on the mountain.",
        },
      ],
    },
    { heading: "What will it be like?" },
    {
      text: "The Bible gives pictures and not a map: a feast, a wedding, a city whose gates are never shut, a river with trees along it. Harps are there, in Revelation, but not people sitting on clouds with wings of their own. That comes from art.",
    },
    {
      text: "Will we know each other? The Bible does not say it outright. But the friends of Jesus knew him when he had risen, though not always at first. It speaks of a judgement too, and that has a page of its own: [What is hell?](hell)",
    },
    { heading: "The hard question" },
    {
      text: "“Isn’t it just wishful thinking?” Sigmund Freud thought so. In 1927 he called religion an illusion: something we believe because we wish it were true. He granted that this does not make it false. Christians answer that it cuts both ways, since someone may also wish that there is no God. What we wish for does not tell us what is so.",
    },
    {
      text: "Christians say that their hope rests on something else, on what happened to one man: [Did Jesus really rise from the dead?](resurrection) From here, nobody can check the rest.",
    },
    {
      text: "Nor does hope do away with grief. In John 11, on the way to the grave of his friend Lazarus and shortly before he calls him out of it, Jesus weeps.",
    },
  ],
  take: [
    "The Christian hope is a world made new, with bodies in it, and not only a place for souls.",
    "What happens until then is where the churches differ, and the Bible says little.",
    "Hope does not do away with grief. Jesus wept too.",
  ],
  attempt:
    "What would you want to have said, and to whom, if there were no more time? Say it to them this week.",
  read: { verse: "1CO 15:35", about: "Paul on the body that is raised" },
  sources: [
    "*Catechism of the Catholic Church*, 1020 to 1060",
    "John Calvin, *Psychopannychia* (1542)",
    "Sigmund Freud, *The Future of an Illusion* (1927)",
    "Oscar Cullmann, *Immortality of the Soul or Resurrection of the Dead?* (1958)",
    "N. T. Wright, *Surprised by Hope* (2007)",
    "The Seventh-day Adventist Church, *Fundamental Beliefs*, 26",
  ],
};
