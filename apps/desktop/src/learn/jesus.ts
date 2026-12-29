import type { Question } from "./types";

export const jesus: Question = {
  id: "jesus",
  asks: "Who was Jesus?",
  line: "What historians agree on, and who Christians say he is",
  words: "jesus christ messiah son of god man divine incarnation historical nicaea prophet",
  short:
    "Nearly every historian agrees that he was a Jewish teacher from Galilee whom the Romans put to death around the year 30. Christians believe that in him God himself came to live as one of us, and it took the church some four hundred years to find words for how that could be.",
  pieces: [
    { heading: "What historians agree on" },
    {
      text: "Hardly any historian today doubts that he lived. He came from Nazareth in Galilee, was baptised by John, told parables about the kingdom of God, gathered followers and was crucified under Pontius Pilate.",
    },
    {
      text: "Writers who were not Christians mention him within a century of his death. Those who say most are Tacitus, a Roman, and Josephus, a Jew, though Christian copyists seem to have added to what Josephus wrote.",
    },
    {
      text: "Jesus left nothing in writing. The letters of Paul were written some twenty to thirty years after his death, and most scholars date the four Gospels to some forty to seventy years after it.",
    },
    { heading: "Who he said he was" },
    {
      text: "In Mark, the shortest Gospel and probably the oldest, he asks his followers straight out.",
    },
    { verse: "MRK 8:29" },
    {
      terms: [
        [
          "Christ",
          "A title, though it looks like a surname. It is Greek for the Hebrew *Messiah*, “the anointed one”: the king whom many Jews hoped that God would send.",
        ],
        [
          "Son of Man",
          "What he most often calls himself. It can simply mean a human being. It is also what Daniel 7 calls the one who comes with the clouds of heaven and is given a kingdom without end.",
        ],
        [
          "Son of God",
          "In the Old Testament a name for Israel, and for its king. The first Christians came to mean much more by it.",
        ],
        [
          "Lord",
          "An everyday word for a master. Jews who read the Bible in Greek also read it in the place of God’s own name, and Paul uses it of Jesus.",
        ],
      ],
    },
    { text: "In the Gospel of John he speaks more openly, and his listeners pick up stones." },
    { verse: "JHN 8:58" },
    {
      text: "“I am” is how God names himself to Moses in Exodus 3. Many scholars think that John is telling us what the church had come to see in Jesus, more than the words he used. Others find the same claim in Mark, where he forgives a man’s sins and some of those listening think that only God can do that.",
    },
    { verse: "MRK 2:5-7" },
    { heading: "Who people say he is" },
    {
      views: [
        {
          name: "God become human",
          held: "the Catholic and Orthodox churches and nearly all Protestant ones",
          because:
            "He is one person, wholly God and wholly human. The council of Nicaea said in 325 that the Son is of one being with the Father, and the council of Chalcedon in 451 that he is both at once, without either being lost in the other. Some eastern churches, such as the Coptic, refused the wording of Chalcedon but believe the same of him. The reason that Athanasius gave: only the one who made us could make us new.",
          verse: "JHN 1:14",
          against:
            "How can he be God and still not know the day of the end, as he says of himself in Mark 13? Jews and Muslims object that God is one, and does not become a man. Many Christians answer that he chose to live within the limits of a human life, others that he meant it was not his to tell. They grant that nobody can fully grasp it, but deny that it is a contradiction.",
        },
        {
          name: "The highest of all that God made",
          held: "Arius, a priest in Egypt in the 300s, and in their own way Jehovah’s Witnesses today",
          because:
            "Jesus prays to his Father, obeys him and calls him greater. So the Son comes from God and stands above everything else that was made. But he is not God himself.",
          verse: "JHN 14:28",
          against:
            "Nicaea turned it down. If Christ was made, Athanasius argued, then Christians worship something that was made, and it could not bring them to God. And in most translations the Gospel of John opens by saying that the Word was God.",
        },
        {
          name: "A prophet",
          held: "Muslims",
          because:
            "The Quran honours him as Isa, born of the virgin Mary, a messenger who did miracles with God’s leave. But God has no son. And they neither killed him nor crucified him, it says, though it was made to look so.",
          verse: "MAT 21:11",
          against:
            "The Quran came some six hundred years later, and nearly all historians, whatever they believe themselves, count the crucifixion among the best attested facts of his life. Muslims hold that God himself has told them what the others got wrong.",
        },
        {
          name: "A teacher whom others came to call God",
          held: "many historians who are not believers, among them Bart Ehrman",
          because:
            "He was a Jewish prophet who expected God to put the world right very soon. Once his followers were sure that he was alive again, they began to speak of him in higher and higher words.",
          verse: "ACT 2:36",
          against:
            "The high words came early, as Ehrman agrees. Within about thirty years Paul writes that Christ was in the form of God, in lines that many think are an even older hymn. Larry Hurtado argued that Jesus was worshipped almost from the start, and by Jews, who worshipped God alone. Christians ask what could have led them to that, if he had given them no reason.",
        },
      ],
    },
    { heading: "“Can’t he just have been a good man?”" },
    {
      text: "C. S. Lewis thought that this is the one thing you cannot say. Someone who goes about forgiving what people have done to others is either lying, out of his mind, or who he says he is.",
    },
    {
      text: "Critics point to a fourth possibility, that the story grew as it was told. How likely that is depends on how far you trust the Gospels ([Can you trust the Bible?](bible)) and on what you think happened after he died ([Did Jesus really rise from the dead?](resurrection)).",
    },
  ],
  take: [
    "Hardly any historian doubts that he lived and was crucified. People disagree about who he was.",
    "“Christ” began as a title. To call him Jesus Christ was to say that he is the Messiah.",
    "The churches teach that he is wholly God and also wholly human, so calling him half God and half man gets them wrong.",
  ],
  attempt:
    "Read the Gospel of Mark as if you had never heard of him. It takes less than two hours, so a few chapters a day will do. When you come to “Who do you say that I am?” in chapter 8, write your own answer in one sentence.",
  read: { verse: "MRK 1:1", about: "where the shortest Gospel begins" },
  watch: { id: "2BfsS4rkZkY", title: "Was Jesus Just A Prophet, Or God With Us?", minutes: 32 },
  sources: [
    "Josephus, *Jewish Antiquities*, books 18 and 20",
    "Tacitus, *Annals*, book 15",
    "Athanasius, *On the Incarnation*, and *Against the Arians*",
    "The creed of Nicaea (325) and the definition of Chalcedon (451)",
    "The Quran, 3:45 to 49, 4:157 and 4:171",
    "C. S. Lewis, *Mere Christianity* (1952)",
    "Larry W. Hurtado, *Lord Jesus Christ* (2003)",
    "Bart D. Ehrman, *How Jesus Became God* (2014)",
  ],
};
