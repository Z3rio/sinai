import type { Question } from "./types";

export const cross: Question = {
  id: "cross",
  asks: "Why did Jesus have to die?",
  line: "How the Bible and the churches explain his death",
  words:
    "jesus die death cross crucified atonement sacrifice ransom blood sins forgive forgiveness",
  short:
    "Christians agree that Jesus died “for us”, and that his death put right what was wrong between people and God. None of the creeds that the churches share says how. The Bible uses several pictures for it, and different churches have leaned on different ones.",
  pieces: [
    { heading: "What happened" },
    {
      text: "The Romans crucified people to frighten the rest. It was a death for slaves and rebels, and the charge written over Jesus was that he was the king of the Jews. For a historian that is reason enough: he was seen as a threat. His followers, though, were soon saying that something else had been going on as well.",
    },
    { verse: "1CO 15:3" },
    {
      text: "Paul says that he was given this and passed it on. Most scholars think that it goes back to the first years after the death.",
    },
    { heading: "The Bible’s own pictures" },
    {
      terms: [
        [
          "The Passover lamb",
          "Jesus dies at Passover, the feast of the night when a lamb’s blood on the door kept death out of the house.",
        ],
        [
          "The sacrifice",
          "In the temple an animal’s life was given to make things clean again between people and God.",
        ],
        [
          "The ransom",
          "What was paid to set a slave or a prisoner free. Jesus uses the word himself.",
        ],
        ["The servant", "Isaiah 53 tells of someone who suffers for what others have done."],
      ],
    },
    { verse: "MRK 10:45" },
    { heading: "How the churches have explained it" },
    {
      views: [
        {
          name: "He won",
          held: "many of the first Christian writers, and the Orthodox churches today. Gustaf Aulén, a Swedish theologian, brought it back to notice in the West around 1930",
          because:
            "People are held captive by sin, death and the devil. Jesus goes into death himself and breaks it from the inside. Good Friday and Easter are one and the same victory.",
          verse: "HEB 2:14",
          against:
            "It says that he won, and less about how. Gregory of Nyssa wrote that the devil was given Jesus as a ransom, and was caught like a fish on a hook. Gregory of Nazianzus, his friend, was outraged: should a robber be paid, and with God himself?",
        },
        {
          name: "He paid what we owed",
          held: "Anselm of Canterbury, who wrote around 1098, and in a gentler form Thomas Aquinas and the Catholic Church",
          because:
            "Sin withholds from God the honour that he is due. We cannot make it good, because everything we have is his already. A human being ought to pay, and only God is able to. So God became a human being.",
          verse: "1PE 1:18-19",
          against:
            "To many it sounds like a lord of the Middle Ages and his wounded honour. And if God wants to forgive, critics ask, why does he not simply do it, as he tells us to?",
        },
        {
          name: "He took the punishment for us",
          held: "John Calvin, and many evangelical churches today",
          because:
            "A good judge does not look away from evil. On the cross God takes the sentence on himself, and so he can forgive without pretending that the wrong did not matter.",
          verse: "ISA 53:5",
          against:
            "It does not seem just to punish someone innocent, and some have called it a father hurting his own child. John Stott and others who hold it say that the Father and the Son are one God and act together, so that the judge himself steps down and takes our place.",
        },
        {
          name: "He shows how far love goes",
          held: "Peter Abelard in the 1100s, as he is usually read, and many liberal Protestants since",
          because:
            "God’s anger is not the obstacle, on this view. The trouble is in us, in hearts that are cold and frightened. When we see how far he is willing to go for us, something in us changes, and we begin to love him back.",
          verse: "ROM 5:8",
          against:
            "Suppose that someone jumps into a river to prove their love for you while you stand safe on the bank. You were in no danger, so it proves nothing. Those who object say that the cross must have done something for us as well as move us.",
        },
      ],
    },
    {
      text: "Many Christians hold more than one of these. C. S. Lewis compared the theories to theories about food: you can eat your dinner and be fed by it without knowing how it feeds you.",
    },
    { heading: "“Why would God need blood in order to forgive?”" },
    {
      text: "Some say that God did not need it. We did, to be able to believe that we are forgiven. Another answer is that forgiving always costs the one who forgives. If somebody breaks what is yours and you let it go, you carry the loss, and on this view God carries it on the cross. There are also Christians who say that in a sense he did need it: what is wrong leads to death, and Hebrews 9:22 says that without blood there is no forgiveness.",
    },
    {
      text: "And in the Gospels nobody sacrifices Jesus against his will. In Mark he asks, the night before, to be spared it, and then says yes. In John he says that he lays his life down himself.",
    },
    { verse: "JHN 10:18" },
  ],
  take: [
    "Christians share the words “for us”. They explain them differently, and many hold several explanations at once.",
    "When someone explains the cross, listen for the picture they are using. Is it a battle, a debt, a court, or an act of love?",
    "Many Christians say that forgiving always costs the one who forgives. Has it been so for you?",
  ],
  attempt:
    "Is there something small that someone owes you, a favour or an apology, that you keep going back to? Let it go this week, carry the cost yourself, and do not mention it to them.",
  read: { verse: "MRK 15:1", about: "the day he died" },
  watch: { id: "0TW-bqdf7_E", title: "On The Cross Jesus Paid For All Of Our Sin", minutes: 29 },
  sources: [
    "Gregory of Nyssa, *The Great Catechism*, 22 to 26",
    "Gregory of Nazianzus, *Oration* 45, 22",
    "Anselm, *Cur Deus Homo* (“Why God Became Man”, about 1098)",
    "Peter Abelard, *Commentary on Romans*",
    "Thomas Aquinas, *Summa Theologiae*, part 3, questions 46 to 49",
    "John Calvin, *Institutes*, book 2, chapter 16",
    "Gustaf Aulén, *Christus Victor* (1931)",
    "C. S. Lewis, *Mere Christianity* (1952)",
    "John Stott, *The Cross of Christ* (1986)",
  ],
};
