import type { Question } from "./types";

export const churches: Question = {
  id: "churches",
  asks: "Why are there so many churches?",
  line: "Three great partings, and what is still shared",
  words:
    "church churches denominations catholic orthodox protestant lutheran reformed anglican baptist methodist pentecostal reformation pope split schism",
  short:
    "Jesus prayed that his followers would be one, and they are not. There were three great partings: over how to speak of Christ, over the pope, and over how we are saved. Power had a hand in all of them. And yet most churches still hold to the same creed.",
  pieces: [
    { heading: "What was meant" },
    { verse: "JHN 17:21" },
    {
      text: "There were quarrels from the start. Some twenty years after Jesus, Paul scolds the Christians in Corinth for splitting into parties, each with its favourite preacher.",
    },
    { verse: "1CO 1:12-13" },
    { heading: "Three great partings" },
    {
      terms: [
        [
          "451",
          "The council of Chalcedon says that Christ is one person in two natures, divine and human. Churches in Egypt, Syria, Armenia and Ethiopia will not use those words, and in time go their own way. They are called Oriental Orthodox, and the Copts are among them. (The Church of the East, in Persia, had gone its own way already.) Leaders on both sides have since said that they believe the same thing about Christ and put it differently.",
        ],
        [
          "1054",
          "East and West. The pope claims authority over all churches, and Constantinople does not accept it. They also argue over a word that the West has added to the creed. That year the pope’s envoy and the patriarch shut each other out, but the break came slowly, and it went deep when crusaders plundered Constantinople in 1204.",
        ],
        [
          "1517",
          "Martin Luther, a monk, protests against the sale of indulgences, which promised people less punishment after death. It grows into a quarrel about how we are saved, and whether the pope and councils or the Bible have the last word. Out of it come the Lutheran, Reformed, Anglican and Anabaptist churches.",
        ],
      ],
    },
    { heading: "The families today" },
    {
      terms: [
        [
          "Catholic",
          "About half of all Christians. One church under the pope, seven sacraments, and tradition beside the Bible.",
        ],
        [
          "Orthodox",
          "Two families: the Eastern, such as the Greek and the Russian, and the Oriental, such as the Coptic and the Ethiopian. In neither does one bishop rule all the churches. Icons, and a very old way of worship.",
        ],
        [
          "Lutheran and Reformed",
          "From the 1500s. Saved by grace, through faith, with the Bible above every other authority. The Presbyterians are Reformed.",
        ],
        [
          "Anglican",
          "The Church of England and those that grew out of it. They often call themselves both Catholic and Reformed.",
        ],
        [
          "Baptist and Methodist",
          "Baptists baptise only those who can say for themselves that they believe. Methodism began as a revival in the Church of England in the 1700s, led by John Wesley.",
        ],
        [
          "Pentecostal",
          "From the early 1900s, and growing fast. The gifts of the Spirit, such as healing and speaking in tongues, are for today.",
        ],
      ],
    },
    { heading: "Three ways to look at it" },
    {
      views: [
        {
          name: "There is one church, and you can point to it",
          held: "the Catholic Church and the Orthodox churches, each of itself",
          because:
            "Christ founded one church and put the apostles at its head, and the bishops have followed them in an unbroken line. Others may have much that is true, but the whole of it is here.",
          verse: "MAT 16:18",
          against:
            "Both say it, and they do not agree with each other. The Orthodox and most Protestants answer Rome that the rock is Peter’s faith, and not an office that others would hold after him. Protestants add that a church can be old and still go wrong. Since the 1960s the Catholic Church has spoken of other baptised Christians as brothers and sisters.",
        },
        {
          name: "The real church cannot be seen",
          held: "many Protestants",
          because:
            "It is made up of all who trust in Christ, whatever it says on the door. The churches that we see matter too, most would say, but they are branches, and none of them is the whole tree.",
          verse: "EPH 1:22-23",
          against:
            "Jesus prayed for a unity that the world would notice. One that nobody can see costs nothing, critics say, and makes it easy to start a new church after every quarrel.",
        },
        {
          name: "It is a wound that has to heal",
          held: "the ecumenical movement, which formed the World Council of Churches in 1948",
          because:
            "Nobody ought to be content with it. So the churches talk, pray and work together, and some that had parted now share communion again.",
          verse: "EPH 4:4-6",
          against:
            "Some fear that unity is bought by keeping quiet about what is true. And it is slow: as a rule Catholics and Protestants still cannot take communion together.",
        },
      ],
    },
    { heading: "What they share" },
    {
      text: "Nearly all of them believe what the creed of Nicaea says: in one God, Father, Son and Holy Spirit, in Jesus Christ who died and rose, in forgiveness, and in the life to come. They read the same New Testament. And nearly all of them baptise and share bread and wine.",
    },
    { heading: "The hard question" },
    {
      text: "“If God is real, why can’t his own people agree?” You may hear that there are more than forty thousand denominations. That figure counts a church once for every country it is in, so the Catholic Church alone is in it many times over.",
    },
    {
      text: "Still, the question stands. Christians have not only argued over these things. They have gone to war and burned each other over them. Many of them would say that this is just what the Bible tells you to expect of people, and that it was never kept secret: many of the letters in the New Testament are written to churches in trouble. But Jesus also gave everyone else a way to judge his followers, and by that measure they have often failed.",
    },
    { verse: "JHN 13:35" },
  ],
  take: [
    "The great partings were about something real, and about power as well.",
    "Nearly all churches share the faith of the old creed. They do not agree on how much the rest matters.",
    "Before you decide that a church is wrong, ask what it is trying to protect.",
  ],
  attempt:
    "Go to a service in a church of another kind than the one you know, or watch one. Look for one thing they have that you would miss if it were gone.",
  read: { verse: "JHN 17:1", about: "the prayer of Jesus the night before he died" },
  sources: [
    "The definition of Chalcedon (451)",
    "Martin Luther, *Ninety-five Theses* (1517)",
    "The Second Vatican Council, *Unitatis Redintegratio* (1964)",
    "Common declaration of Pope Paul VI and Pope Shenouda III (1973)",
    "Diarmaid MacCulloch, *A History of Christianity* (2009)",
    "Todd M. Johnson and Gina A. Zurlo, *World Christian Encyclopedia* (third edition, 2020)",
  ],
};
