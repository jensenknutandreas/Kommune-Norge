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
 water:{name:"Vannverk",icon:"💧",color:"#70b1c4",base:20,cost:80000,capacity:500,op:3,unit:"kapasitetsenheter"},
 upper:{name:"Videregående skole",icon:"🎓",color:"#bd927b",base:120,cost:480000,capacity:550,op:0,unit:"elevplasser",county:true},
 terminal:{name:"Bussterminal",icon:"🚌",color:"#8ca2b9",base:15,cost:200000,capacity:100,op:0,unit:"avganger/dag",county:true}
};
const GRANTS=[
["Fritidsklubbløftet","Oppvekst",8,.25,"club"],["Inkludering av barn og unge","Oppvekst",3,.1,"club"],["Ferie- og fritidstilbud","Oppvekst",1.5,.1,"club"],["Utstyrssentral","Oppvekst",1,.15,"club"],["Ungdomsfestival","Kultur",1.2,.2,"culture"],["Bibliotekutvikling","Kultur",4,.25,"library"],["Kulturbygg","Kultur",18,.35,"culture"],["Nærmiljøanlegg","Idrett",3,.3,"sports"],["Idrettsanlegg","Idrett",25,.45,"sports"],["Svømmeanlegg","Idrett",40,.5,"sports"],["Byvekstavtale","Samferdsel",120,.35,"road"],["Gang- og sykkelveier","Samferdsel",22,.25,"road"],["Trafikksikkerhet","Samferdsel",8,.25,"road"],["Kollektivknutepunkt","Samferdsel",35,.35,"terminal"],["Fylkesveiforbindelse","Samferdsel",55,.3,"road"],["Skolerehabilitering","Skole",35,.3,"school"],["Ny skole","Skole",65,.4,"school"],["Læringsmiljø","Skole",5,.2,"secondary"],["Barnehagekapasitet","Oppvekst",14,.3,"kind"],["Omsorgsbygg","Helse",50,.4,"care"],["Folkehelse","Helse",4,.15,"park"],["Demensvennlig kommune","Helse",7,.25,"care"],["Grønt næringsliv","Næring",25,.4,"industry"],["Næringspark","Næring",18,.35,"industry"],["Sentrumsutvikling","Næring",15,.35,"commercial"],["Boligutvikling","Bolig",12,.25,"residential"],["Distriktsløftet","Distrikt",15,.3,"residential"],["Lokal energiproduksjon","Klima",32,.4,"energy"],["Energieffektivisering","Klima",12,.25,"school"],["Klimatilpasning","Klima",18,.3,"water"],["Grønne uteområder","Klima",5,.25,"park"],["Vann og avløp","Beredskap",30,.35,"water"],["Brannberedskap","Beredskap",12,.3,"fire"],["Digital infrastruktur","Distrikt",8,.25,"industry"],["Regionale samarbeidsprosjekter","Regionalt",10,.2,"terminal"],["Europeisk ungdomssamarbeid","Oppvekst",2,.15,"club"]
].map(([name,sector,amount,match,type],i)=>({id:i,name,sector,amount,match,type}));
const MONTHS=["Januar","Februar","Mars","April","Mai","Juni","Juli","August","September","Oktober","November","Desember"];
const W=28,H=22;
const TABS=[["map","▦","Kart"],["finance","◉","Økonomi"],["assets","▤","Eiendom"],["traffic","⇄","Samferdsel"],["grants","✦","Tilskudd"],["politics","⚑","Politikk"],["events","!","Saker"]];
