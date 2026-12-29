import type { Question } from "./types";

export const resurrection: Question = {
  id: "resurrection",
  asks: "Did Jesus really rise from the dead?",
  line: "How believers and doubters explain the first Easter",
  words: "jesus rise risen rose resurrection easter empty tomb miracle witnesses proof evidence",
  short:
    "If it did not happen, Paul wrote, then Christian faith is empty. Most historians, believers or not, agree that his followers were soon convinced that they had seen him alive. The argument is over what convinced them.",
  pieces: [
    { heading: "Why Paul says it matters" },
    { verse: "1CO 15:14" },
    { heading: "What most historians grant" },
    {
      text: "Not all the scholars who study this are believers, but most of them agree on a few things.",
    },
    {
      terms: [
        ["He died", "Crucifixion was meant to kill, and hardly anyone lived through it."],
        [
          "People said they saw him",
          "Soon afterwards, and not just one of them. Paul lists Peter, the Twelve, more than five hundred at once, James, and last of all himself.",
        ],
        [
          "It changed them",
          "In the Gospels they run away when he is arrested. Before long they were preaching in the city where he had been killed, and some of them were put to death for it.",
        ],
        [
          "Paul had been against them",
          "He says so himself: he had tried to destroy the church. James, the brother of Jesus, does not seem to have followed him while he lived either, and later he led the church in Jerusalem.",
        ],
      ],
    },
    {
      text: "Paul’s list is the oldest thing we have on it. He wrote it down around the year 55, and says that he had been given it, probably only a few years after the death.",
    },
    { verse: "1CO 15:5-8" },
    {
      text: "On the empty tomb they agree less. In all four Gospels it is women who find it. In those days a woman’s word often counted for less, so many say that nobody making up a story would have chosen them. Others point out that Paul says that he was buried but never mentions an empty tomb, and that crucified men were often left without a grave.",
    },
    { heading: "How people explain it" },
    {
      views: [
        {
          name: "He rose",
          held: "all the large churches, and scholars such as N. T. Wright",
          because:
            "It explains everything at once: the tomb, those who saw him, and why Jews began to say such a thing. Many of them expected the dead to rise at the end of time. But nobody, Wright argues, expected one man to rise in the middle of it, so something must have made them think so.",
          verse: "LUK 24:39",
          against:
            "Hardly anything is better known than that the dead stay dead. David Hume argued that we should believe in a miracle only if it would be a greater miracle for the witnesses to be wrong, and that this has never been so. To believers this decides the matter before looking. If there is a God, they say, it is not so unlikely.",
        },
        {
          name: "They saw him in visions",
          held: "Gerd Lüdemann, Bart Ehrman and many others who do not believe",
          because:
            "People who grieve quite often see or hear the one they have lost. Peter, who had denied knowing Jesus, may have been the first, and his certainty spread to the others. What Acts tells of Paul is a light and a voice.",
          verse: "ACT 9:3-4",
          against:
            "Visions usually come to one person at a time, and people who see their dead seldom conclude that the grave is empty. Nor was Paul grieving. Their reply is that such certainty spreads easily from one person to the next, and that guilt can bring on visions just as grief can.",
        },
        {
          name: "There was a mistake or a trick",
          held: "the first opponents, according to Matthew, and a few people since",
          because:
            "Someone took the body, or the women went to the wrong tomb, or he was not quite dead. The first of these is old: Matthew says that it was still going round when he wrote.",
          verse: "MAT 28:13",
          against:
            "Hardly any scholar thinks that the disciples lied or that Jesus lived through it. People do not usually die for what they know is a lie. If someone else moved the body, that explains an empty tomb, but not why people said that they had seen him. As for a man who crept half dead out of a tomb, he could not have made anyone think that he had conquered death. That was pointed out by David Friedrich Strauss, who did not believe in the resurrection himself.",
        },
        {
          name: "True, but not something you could have filmed",
          held: "Rudolf Bultmann, and some liberal theologians after him",
          because:
            "“He is risen” is how the first Christians said that his death was not the end of him and that he was still speaking to them. What rose, on this view, was their faith. Christ is alive wherever he is preached.",
          verse: "LUK 24:30-31",
          against:
            "Paul does not seem to mean it so. He names people who were still alive and could be asked. And if nothing happened to Jesus himself, critics say, then “he is risen” only says something about his friends.",
        },
      ],
    },
    { heading: "“Don’t the Gospels contradict each other?”" },
    {
      text: "They do differ: on how many women went to the tomb, on who met them there, and on whether the disciples saw him in Galilee, in Jerusalem or both. Doubters see a story that grew. Others see what you would expect of real witnesses, who agree on the main thing and not on the details, and say that an invented story would have been tidied up.",
    },
    {
      text: "One of the Twelve would not take the others’ word for it either. Thomas asks to see for himself, and he is not sent away.",
    },
    { verse: "JHN 20:27" },
    { heading: "What it would mean" },
    {
      text: "Christians believe that Easter proved Jesus right. They also see in it the beginning of what they hope for everyone: [What happens when you die?](death)",
    },
  ],
  take: [
    "Most historians agree that his followers were soon sure that they had seen him alive. Every explanation has to deal with that.",
    "How likely you find it depends a good deal on whether you think that miracles can happen at all. It helps to know which way you lean.",
    "If you doubt it, so did Thomas, who was one of the Twelve.",
  ],
  attempt:
    "Read the four accounts one after the other: Matthew 28, Mark 16, Luke 24 and John 20. Write down one thing they all say and one where they differ. Then ask yourself what you would expect of four witnesses.",
  read: { verse: "JHN 20:1", about: "the morning at the tomb" },
  watch: {
    id: "uBKdck_0lGU",
    title: "Could Eyewitnesses See Jesus Risen From The Dead?",
    minutes: 46,
  },
  sources: [
    "David Hume, “Of Miracles” (1748)",
    "David Friedrich Strauss, *A New Life of Jesus* (1864)",
    "Rudolf Bultmann, “New Testament and Mythology” (1941)",
    "Gerd Lüdemann, *The Resurrection of Jesus* (1994)",
    "N. T. Wright, *The Resurrection of the Son of God* (2003)",
    "Bart D. Ehrman, *How Jesus Became God* (2014)",
    "Dale C. Allison, *The Resurrection of Jesus* (2021)",
  ],
};
