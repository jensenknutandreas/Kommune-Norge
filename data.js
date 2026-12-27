"use strict";
const TYPES={
 school:{name:"Barneskole",icon:"🏫",color:"#c78d6c",base:75,cost:500000,capacity:300,op:16,unit:"elevplasser"},
 secondary:{name:"Ungdomsskole",icon:"🏫",color:"#b98667",base:100,cost:550000,capacity:350,op:18,unit:"elevplasser"},
 kind:{name:"Barnehage",icon:"🧸",color:"#e0ba75",base:15,cost:300000,capacity:80,op:4,unit:"plasser"},
 club:{name:"Fritidsklubb",icon:"🎮",color:"#9c92c6",base:6,cost:120000,capacity:70,op:2,unit:"besøkende"},
 care:{name:"Sykehjem",icon:"✚",color:"#dcadbb",base:40,cost:1500000,capacity:60,op:20,unit:"plasser"},
 sports:{name:"Idrettshall",icon:"⚽",color:"#8ca8ba",base:22,cost:160000,capacity:200,op:4,unit:"besøkende"},
 culture:{name:"Kulturhus",icon:"♫",color:"#b39ac5",base:25,cost:200000,capacity:200,op:5,unit:"plasser"},
 townhall:{name:"Rådhus",icon:"🏛",color:"#ceba9d",base:35,cost:200000,capacity:150,op:8,unit:"arbeidsplasser"},
 fire:{name:"Brannstasjon",icon:"🚒",color:"#cc7868",base:30,cost:800000,capacity:25,op:8,unit:"ansatte"},
 library:{name:"Bibliotek",icon:"📚",color:"#91aeba",base:14,cost:140000,capacity:100,op:3,unit:"plasser"},
 parking:{name:"Parkeringshus",icon:"P",color:"#8297a6",base:3,cost:220000,capacity:200,op:1,unit:"plasser"},
 park:{name:"Park",icon:"🌳",color:"#68a072",base:1,cost:10000,capacity:50,op:.3,unit:"besøkende"},
 energy:{name:"Energiselskap",icon:"⚡",color:"#d0b55f",base:18,cost:1000000,capacity:20,op:2,unit:"MW"},
 sewer:{name:"Avløpsanlegg",icon:"≈",color:"#76aab0",base:12,cost:60000,capacity:300,op:2,unit:"kapasitetsenheter"},
 water:{name:"Vannverk",icon:"💧",color:"#70b1c4",base:20,cost:80000,capacity:500,op:3,unit:"kapasitetsenheter"},
 upper:{name:"Videregående skole",icon:"🎓",color:"#bd927b",base:120,cost:480000,capacity:550,op:0,unit:"elevplasser",county:true},
 terminal:{name:"Bussterminal",icon:"🚌",color:"#8ca2b9",base:15,cost:200000,capacity:100,op:0,unit:"avganger/dag",county:true}
};
const GRANTS=[
["Fritidsklubbløftet","Oppvekst",8,.25,"club"],["Inkludering av barn og unge","Oppvekst",3,.1,"club"],["Ferie- og fritidstilbud","Oppvekst",1.5,.1,"club"],["Utstyrssentral","Oppvekst",1,.15,"club"],["Ungdomsfestival","Kultur",1.2,.2,"culture"],["Bibliotekutvikling","Kultur",4,.25,"library"],["Kulturbygg","Kultur",18,.35,"culture"],["Nærmiljøanlegg","Idrett",3,.3,"sports"],["Idrettsanlegg","Idrett",25,.45,"sports"],["Svømmeanlegg","Idrett",40,.5,"sports"],["Byvekstavtale","Samferdsel",120,.35,"road"],["Gang- og sykkelveier","Samferdsel",22,.25,"road"],["Trafikksikkerhet","Samferdsel",8,.25,"road"],["Kollektivknutepunkt","Samferdsel",35,.35,"terminal"],["Fylkesveiforbindelse","Samferdsel",55,.3,"road"],["Skolerehabilitering","Skole",35,.3,"school"],["Ny skole","Skole",65,.4,"school"],["Læringsmiljø","Skole",5,.2,"secondary"],["Barnehagekapasitet","Oppvekst",14,.3,"kind"],["Omsorgsbygg","Helse",50,.4,"care"],["Folkehelse","Helse",4,.15,"park"],["Demensvennlig kommune","Helse",7,.25,"care"],["Grønt næringsliv","Næring",25,.4,"industry"],["Næringspark","Næring",18,.35,"industry"],["Sentrumsutvikling","Næring",15,.35,"commercial"],["Boligutvikling","Bolig",12,.25,"residential"],["Distriktsløftet","Distrikt",15,.3,"residential"],["Lokal energiproduksjon","Klima",32,.4,"energy"],["Energieffektivisering","Klima",12,.25,"school"],["Klimatilpasning","Klima",18,.3,"water"],["Grønne uteområder","Klima",5,.25,"park"],["Vann og avløp","Beredskap",30,.35,"water"],["Brannberedskap","Beredskap",12,.3,"fire"],["Digital infrastruktur","Distrikt",8,.25,"industry"],["Regionale samarbeidsprosjekter","Regionalt",10,.2,"terminal"],["Europeisk ungdomssamarbeid","Oppvekst",2,.15,"club"]
].map(([name,sector,amount,match,type],i)=>({id:i,name,sector,amount,match,type}));
const MONTHS=["Januar","Februar","Mars","April","Mai","Juni","Juli","August","September","Oktober","November","Desember"];
const W=162,H=126, OLDW=28,OLDH=22, OFFSET_X=22,OFFSET_Y=8, SECTOR=18;
const TABS=[["map","▦","Kart"],["finance","◉","Økonomi"],["assets","▤","Eiendom"],["traffic","⇄","Samferdsel"],["grants","✦","Tilskudd"],["politics","⚑","Politikk"],["events","!","Saker"]];

Object.assign(TYPES,{
 museum:{name:"Kunstmuseum",icon:"▣",color:"#cbbc9e",base:14,cost:85000,capacity:180,op:0,unit:"besøkende/dag",business:"museum"},
 cinema:{name:"Kino",icon:"🎬",color:"#8c9faf",base:12,cost:120000,capacity:160,op:0,unit:"seter",business:"cinema"},
 hotel:{name:"Hotell",icon:"H",color:"#b49ac0",base:10,cost:750000,capacity:90,op:0,unit:"rom",business:"hotel"},
 restaurant:{name:"Restaurant",icon:"🍴",color:"#c88f70",base:1.6,cost:45000,capacity:60,op:0,unit:"sitteplasser",business:"restaurant"},
 shopping:{name:"Kjøpesenter",icon:"▥",color:"#d5a86a",base:16,cost:95000,capacity:300,op:0,unit:"kunder/dag",business:"shopping"},
 aquarium:{name:"Akvarium",icon:"◉",color:"#6fa8b8",base:19,cost:80000,capacity:230,op:0,unit:"besøkende/dag",business:"aquarium"},
 amusement:{name:"Opplevelsespark",icon:"★",color:"#d5ab67",base:26,cost:100000,capacity:400,op:0,unit:"besøkende/dag",business:"amusement"},
 camping:{name:"Campingplass",icon:"△",color:"#81a578",base:2,cost:70000,capacity:100,op:0,unit:"plasser",business:"camping"},
 conference:{name:"Kongressenter",icon:"▧",color:"#a7a7b8",base:20,cost:100000,capacity:300,op:0,unit:"deltakere/dag",business:"conference"},
 marina:{name:"Gjestehavn",icon:"⚓",color:"#83b8c4",base:4,cost:80000,capacity:60,op:0,unit:"plasser",business:"marina"},
 market:{name:"Matmarked",icon:"▦",color:"#d1a46f",base:1.5,cost:50000,capacity:80,op:0,unit:"kunder/dag",business:"market"}
});
const BUSINESS={
 museum:{price:110,unit:"billett",days:26,staff:8,variable:13,appeal:22,reference:110},
 cinema:{price:135,unit:"billett",days:30,staff:7,variable:40,appeal:16,reference:135},
 hotel:{price:1090,unit:"romnatt",days:30,staff:16,variable:240,appeal:9,reference:1090},
 restaurant:{price:260,unit:"gjennomsnittskjøp",days:28,staff:8,variable:110,appeal:8,reference:260},
 shopping:{price:320,unit:"gjennomsnittskjøp",days:27,staff:14,variable:235,appeal:13,reference:320},
 aquarium:{price:175,unit:"billett",days:28,staff:14,variable:40,appeal:30,reference:175},
 amusement:{price:290,unit:"billett",days:22,staff:24,variable:90,appeal:44,reference:290},
 camping:{price:380,unit:"overnatting",days:30,staff:4,variable:65,appeal:10,reference:380},
 conference:{price:550,unit:"deltaker",days:12,staff:8,variable:180,appeal:16,reference:550},
 marina:{price:290,unit:"båtnatt",days:30,staff:3,variable:50,appeal:9,reference:290},
 market:{price:165,unit:"gjennomsnittskjøp",days:26,staff:4,variable:85,appeal:6,reference:165}
};
const ART=[
 {id:"a0",name:"Lys over skjærgården",artist:"Ingrid Varde",genre:"Kystlandskap",year:1924,price:.45,appeal:9,colors:["#8ebec7","#d9c390","#466b5d"]},
 {id:"a1",name:"Det stille torget",artist:"Elias Nordli",genre:"Byliv",year:1932,price:.33,appeal:7,colors:["#d4a274","#bdb7a3","#586b68"]},
 {id:"a2",name:"Natt over fjellene",artist:"Maja Løkke",genre:"Modernisme",year:1958,price:1.1,appeal:16,colors:["#223d66","#a6a5bb","#55754e"]},
 {id:"a3",name:"Mellom to hav",artist:"Thea Sunde",genre:"Samtidskunst",year:2017,price:.75,appeal:13,colors:["#0b7290","#e4bd65","#3c8579"]},
 {id:"a4",name:"Vår i havna",artist:"Karin Viken",genre:"Impresjonisme",year:1912,price:.65,appeal:12,colors:["#cee0c2","#ebc794","#6b98aa"]},
 {id:"a5",name:"Rød linje",artist:"Jakob Foss",genre:"Abstrakt",year:1986,price:.85,appeal:14,colors:["#e4aa91","#a73b43","#383649"]},
 {id:"a6",name:"Skogen husker",artist:"Lea Andersen",genre:"Natur",year:2005,price:.32,appeal:8,colors:["#90a773","#44644d","#d2bb8c"]},
 {id:"a7",name:"Over takene",artist:"Mikkel Havn",genre:"Bylandskap",year:1949,price:.58,appeal:10,colors:["#d9c8a2","#ae7c64","#6d8f9e"]},
 {id:"a8",name:"Stille strøm",artist:"Solveig Kjær",genre:"Abstrakt",year:2021,price:1.32,appeal:20,colors:["#678199","#c9d3db","#bea169"]},
 {id:"a9",name:"Det grønne rommet",artist:"Aksel Moen",genre:"Interiør",year:1964,price:.4,appeal:9,colors:["#6d9872","#d1bc86","#5b6770"]}
];
const FILMS=[
 {id:"f0",name:"Siste ferge",genre:"Drama",appeal:67,fee:.035,share:.27},
 {id:"f1",name:"Stjernejakten",genre:"Familie",appeal:84,fee:.055,share:.36},
 {id:"f2",name:"Under bølgene",genre:"Eventyr",appeal:91,fee:.095,share:.43},
 {id:"f3",name:"Byen som sov",genre:"Thriller",appeal:77,fee:.045,share:.32},
 {id:"f4",name:"Sommer på Sørlandet",genre:"Komedie",appeal:87,fee:.068,share:.38},
 {id:"f5",name:"En ny horisont",genre:"Dokumentar",appeal:45,fee:.012,share:.15},
 {id:"f6",name:"Mysteriet i tåken",genre:"Krim",appeal:74,fee:.040,share:.32},
 {id:"f7",name:"Planeten utenfor",genre:"Sci-fi",appeal:95,fee:.115,share:.46},
 {id:"f8",name:"Små store øyeblikk",genre:"Romantikk",appeal:63,fee:.03,share:.25}
];
const SECTORS=[
 ["Vestskogen","0:0"],["Nordmarka","1:0"],["Nordbyen","2:0"],["Fjordøyene","3:0"],
 ["Vestre dal","0:1"],["Solvik vest","1:1"],["Sentrum og havna","2:1"],["Ytre fjord","3:1"],
 ["Sørbygda","0:2"],["Sørmarka","1:2"],["Sørkysten","2:2"],["Skjærgården","3:2"]
].map(([name,id],i)=>({name,id,x:i%4,y:Math.floor(i/4),cost:8+((i*7)%7)+Math.floor(i/4)*2,price:16+(i%4)*5}));

// The original twelve districts preserve their IDs; new districts expand east and south.
for(let y=0;y<H/SECTOR;y++)for(let x=0;x<W/SECTOR;x++){
 const id=x+":"+y;if(SECTORS.some(s=>s.id===id))continue;
 const places=["Fjordvik","Bjørkeli","Sjøgløtt","Havnevik","Lindalen","Åsane","Skogheim","Bergvika","Vikstrand","Havlandet","Solstranda","Lyngmo","Grønnåsen","Langøya","Vestrevik","Storvika","Sørfjell"];
 let name=places[(x*7+y*11)%places.length]+" "+["nord","øst","sør","vest"][(x+y)%4];
 SECTORS.push({id,x,y,name,cost:6+(x+y)%5,price:14+(x+y)*2});
}
