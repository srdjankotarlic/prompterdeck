'use strict';
const test = require('node:test');
const assert = require('node:assert');
const VT = require('../ui/voice-track.js');

const SCRIPT = VT.tokenize(`Dobro veče i hvala vam što ste došli.
Danas ćemo pričati o tome kako crkva može bolje da služi zajednici.
Molim vas da isključite telefone.
Hvala vam. Sada molim pastora da izađe.
Danas ćemo pričati i o mladima, i o tome kako da ih uključimo.`);

const at = (word, from = 0) => SCRIPT.indexOf(VT.normalize(word), from);

test('one spelling for Latin, Cyrillic, diacritics and case', () => {
  assert.strictEqual(VT.normalize('Ђорђе'), 'djordje');
  assert.strictEqual(VT.normalize('Đorđe'), 'djordje');
  assert.strictEqual(VT.normalize('ČAŠA,'), 'casa');
  assert.strictEqual(VT.normalize('Љубав'), 'ljubav');
  assert.deepStrictEqual(VT.tokenize('Добро вече, hvala!'), ['dobro', 'vece', 'hvala']);
});

test('Whisper words with mistakes still find the place', () => {
  // What whisper-base really returned for the first two sentences.
  const heard = VT.tokenize('Dobro veče ih vala vam što ste dosili, da našćemo pričati o tom je kako cerkva mori bolje da služi za jednici');
  const r = VT.locate(SCRIPT, 0, heard);
  assert.ok(r, 'found');
  assert.strictEqual(r.next, at('zajednici') + 1);
});

test('follows word by word as the speaker goes on', () => {
  let cur = 0;
  const said = ['dobro veče i hvala', 'hvala vam što ste došli', 'došli danas ćemo pričati o tome'];
  for (const s of said) {
    const r = VT.locate(SCRIPT, cur, VT.tokenize(s));
    assert.ok(r && r.next >= cur, s);
    cur = r.next;
  }
  assert.strictEqual(cur, at('tome') + 1);
});

test('a phrase that comes twice matches the copy near the speaker, not the later one', () => {
  const second = at('danas', at('danas') + 1);
  const r = VT.locate(SCRIPT, at('danas'), VT.tokenize('danas ćemo pričati'));
  assert.strictEqual(r.next, at('pricati') + 1);
  // Near the second copy it follows the second copy.
  const r2 = VT.locate(SCRIPT, second, VT.tokenize('danas ćemo pričati'));
  assert.strictEqual(r2.next, at('pricati', second) + 1);
});

test('one word, or words from far away, do not move the prompter', () => {
  assert.strictEqual(VT.locate(SCRIPT, 0, VT.tokenize('hvala')), null);
  assert.strictEqual(VT.locate(SCRIPT, 0, VT.tokenize('ovo nema veze sa tekstom uopšte')), null);
  // The same two words exist far ahead; with only two words it waits.
  assert.strictEqual(VT.locate(SCRIPT, 0, VT.tokenize('mladima uključimo'), { ahead: 200 }), null);
});

test('a skipped sentence ahead is found when enough words match', () => {
  const r = VT.locate(SCRIPT, 0, VT.tokenize('molim vas da isključite telefone'));
  assert.strictEqual(r.next, at('telefone') + 1);
});

test('extra words from the speaker or noise at the end do not break it', () => {
  const r = VT.locate(SCRIPT, 0, VT.tokenize('hvala vam što ste došli eee'));
  assert.ok(r);
  assert.strictEqual(r.next, at('dosli') + 1);
});

test('letters: swallowed letters, split and joined words still find the place', () => {
  const heard = VT.tokenize('dobro vee i vala vam sto ste dosli danas cemo pricat o tom kako crkva moze bolje da sluzi za jednic');
  const r = VT.locateLetters(SCRIPT, 0, heard);
  assert.ok(r, 'found');
  assert.ok(Math.abs(r.next - (at('zajednici') + 1)) <= 1, `next ${r.next}`);
});

test('letters: unrelated speech and a lone word do not move the prompter', () => {
  assert.strictEqual(VT.locateLetters(SCRIPT, 0, VT.tokenize('hvala')), null);
  assert.strictEqual(VT.follow(SCRIPT, 0, VT.tokenize('juče sam bio na pijaci i kupio paradajz')), null);
  assert.strictEqual(VT.follow(SCRIPT, 0, VT.tokenize('mladima uključimo'), { ahead: 200 }), null);
});

test('follow: a repeated phrase stays near the speaker', () => {
  const r = VT.follow(SCRIPT, at('danas'), VT.tokenize('danas ćemo pričati'));
  assert.strictEqual(r.next, at('pricati') + 1);
});

test('follow: whisper splits and garbles long words', () => {
  const tech = VT.tokenize('Pre svakog koncerta tonski majstor proverava mikrofone i monitore radi što boljeg i čistijeg zvuka. Uzroci kvarova su najčešće oštećeni kablovi, vlaga ili pregrejani pojačivači u zadnjem delu bine');
  const r = VT.follow(tech, 0, VT.tokenize('svakog koncerta tonski majs tor proverava mikro fone'));
  assert.ok(r && Math.abs(r.next - (tech.indexOf('mikrofone') + 1)) <= 1, JSON.stringify(r));
  const r2 = VT.follow(tech, tech.indexOf('zvuka'), VT.tokenize('uzroci i kvarova su najčešće ošte ćeni kablovi'));
  assert.ok(r2 && Math.abs(r2.next - (tech.indexOf('kablovi') + 1)) <= 1, JSON.stringify(r2));
});

// A longer talk: the speaker may skip whole paragraphs forward or back.
const TALK = VT.tokenize(`Dobro veče i hvala vam što ste došli. Danas ćemo pričati o tome kako crkva može bolje da služi zajednici.
Prvo želim da vam ispričam kako je sve počelo pre deset godina u jednom malom stanu na periferiji grada.
Tada nas je bilo samo petoro, a sastajali smo se svake srede posle posla da zajedno čitamo i razgovaramo.
Polako su dolazili komšije, pa njihovi prijatelji, i stan je postao premali za sve koji su želeli da budu deo toga.
Onda smo iznajmili staru salu pored škole i prvi put organizovali besplatne časove engleskog za decu iz kraja.
Danas imamo tim od trideset volontera koji svake nedelje kuvaju obrok za starije sugrađane koji žive sami.
Na kraju želim da zahvalim svima koji su pomogli i da vas pozovem na čaj u sali pored ulaza.`);
const tat = (word, from = 0) => TALK.indexOf(VT.normalize(word), from);

test('tracker: a jump three paragraphs ahead is followed after a short confirmation', () => {
  const t = new VT.Tracker(TALK);
  let cur = 0;
  let r = t.hear('dobro veče i hvala vam', cur, 0); cur = r.next;
  // Whisper's version of a sentence far ahead, heard twice as the window slides.
  r = t.hear('danas imamo tim od trideset', cur, 1000);
  if (!r) r = t.hear('imamo tim od trideset volontera koji', cur, 1500);
  assert.ok(r && r.jump, 'jumped');
  assert.ok(Math.abs(r.next - (tat('koji', tat('volontera')) + 1)) <= 2, `next ${r.next}`);
});

test('tracker: a long clear sentence far away jumps at once', () => {
  const t = new VT.Tracker(TALK);
  const r = t.hear('onda smo iznajmili staru salu pored škole i prvi put organizovali', 3, 0);
  assert.ok(r && r.jump);
  assert.strictEqual(r.next, tat('organizovali') + 1);
});

test('tracker: going back to an earlier paragraph is followed too', () => {
  const t = new VT.Tracker(TALK);
  const end = tat('caj');
  const r = t.hear('tada nas je bilo samo petoro a sastajali smo se', end, 0);
  assert.ok(r && r.jump);
  assert.strictEqual(r.next, tat('se', tat('sastajali')) + 1);
});

test('tracker: a few common words far away do not move it', () => {
  const t = new VT.Tracker(TALK);
  assert.strictEqual(t.hear('i da vas pozovem', 0, 0), null);
  assert.strictEqual(t.hear('juče sam bio na pijaci', 0, 500), null);
  // Two different weak far places in a row are not a confirmation.
  t.hear('prvi put organizovali besplatne', 0, 1000);
  assert.strictEqual(t.hear('koji žive sami', 0, 1500), null);
});

test('numbers: digits and spoken numbers are the same word', () => {
  VT.setLanguage('sr');
  assert.strictEqual(VT.normalize('30'), 'trideset');
  assert.strictEqual(VT.normalize('35'), 'tridesetpet');
  assert.strictEqual(VT.normalize('2026'), 'dvehiljadedvadesetsest');
  assert.strictEqual(VT.normalize('1000'), 'hiljadu');
  const t = new VT.Tracker(TALK);
  const r = t.hear('danas imamo tim od 30 volontera koji svake nedelje', 0, 0);
  assert.ok(r && r.jump, 'jumped on digits');
  assert.strictEqual(r.next, tat('nedelje') + 1);
  VT.setLanguage('en');
  assert.strictEqual(VT.normalize('42'), 'fortytwo');
  VT.setLanguage('sr');
});

// One opening sentence in every language the recognizer offers.
const SAMPLES = {
  sr: 'Dobro veče i hvala vam što ste došli. Danas ćemo pričati o tome kako možemo bolje da služimo našem gradu.',
  hr: 'Dobra večer i hvala vam što ste došli. Danas ćemo govoriti o tome tko je bio ovdje prije dvije tisuće godina.',
  sl: 'Dober večer in hvala, da ste prišli. Danes bomo govorili o tem, kako lahko bolje služimo našemu mestu.',
  mk: 'Добра вечер и ви благодарам што дојдовте. Денес ќе зборуваме за тоа како можеме подобро да му служиме на градот.',
  en: 'Good evening and thank you for coming. Today we will talk about how we can serve our city better.',
  de: 'Guten Abend und danke, dass Sie gekommen sind. Heute sprechen wir darüber, wie wir unserer Stadt besser dienen können.',
  fr: "Bonsoir et merci d'être venus. Aujourd'hui, nous allons parler de la façon dont nous pouvons mieux servir notre ville.",
  es: 'Buenas noches y gracias por venir. Hoy vamos a hablar de cómo podemos servir mejor a nuestra ciudad.',
  it: 'Buonasera e grazie per essere venuti. Oggi parleremo di come possiamo servire meglio la nostra città.',
  pt: 'Boa noite e obrigado por terem vindo. Hoje vamos falar sobre como podemos servir melhor a nossa cidade.',
  nl: 'Goedenavond en bedankt dat jullie gekomen zijn. Vandaag praten we over hoe we onze stad beter kunnen dienen.',
  pl: 'Dobry wieczór i dziękuję, że przyszliście. Dzisiaj porozmawiamy o tym, jak możemy lepiej służyć naszemu miastu.',
  cs: 'Dobrý večer a děkuji, že jste přišli. Dnes budeme mluvit o tom, jak můžeme lépe sloužit našemu městu.',
  sk: 'Dobrý večer a ďakujem, že ste prišli. Dnes budeme hovoriť o tom, ako môžeme lepšie slúžiť nášmu mestu.',
  hu: 'Jó estét, és köszönöm, hogy eljöttek. Ma arról beszélünk, hogyan szolgálhatjuk jobban a városunkat.',
  ro: 'Bună seara și vă mulțumesc că ați venit. Astăzi vom vorbi despre cum putem sluji mai bine orașul nostru.',
  bg: 'Добър вечер и благодаря, че дойдохте. Днес ще говорим за това как можем да служим по-добре на нашия град.',
  ru: 'Добрый вечер и спасибо, что пришли. Сегодня мы поговорим о том, как мы можем лучше служить нашему городу.',
  uk: 'Добрий вечір і дякую, що прийшли. Сьогодні ми поговоримо про те, як ми можемо краще служити нашому місту.',
  el: 'Καλησπέρα και ευχαριστώ που ήρθατε. Σήμερα θα μιλήσουμε για το πώς μπορούμε να υπηρετήσουμε καλύτερα την πόλη μας.',
  tr: 'İyi akşamlar ve geldiğiniz için teşekkürler. Bugün şehrimize nasıl daha iyi hizmet edebileceğimizi konuşacağız.',
  sv: 'God kväll och tack för att ni kom. I dag ska vi prata om hur vi bättre kan tjäna vår stad.',
  no: 'God kveld og takk for at dere kom. I dag skal vi snakke om hvordan vi kan tjene byen vår bedre.',
  da: 'God aften og tak fordi I kom. I dag vil vi tale om, hvordan vi bedre kan tjene vores by.',
  fi: 'Hyvää iltaa ja kiitos, että tulitte. Tänään puhumme siitä, miten voimme palvella kaupunkiamme paremmin.'
};

test('detect the language: the script tells which language to listen for', () => {
  for (const [lang, text] of Object.entries(SAMPLES)) assert.strictEqual(VT.detectLanguage(text), lang, text);
  assert.strictEqual(VT.detectLanguage('Добро вече и хвала вам што сте дошли. Данас ћемо причати о томе.'), 'sr');
});

test('every language: the speaker is followed through its own script', () => {
  for (const [lang, text] of Object.entries(SAMPLES)) {
    VT.setLanguage(lang);
    const tokens = VT.tokenize(text);
    const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
    const t = new VT.Tracker(tokens);
    // The second half of the sentence, said without its first word.
    const half = Math.floor(words.length / 2);
    const r = t.hear(words.slice(half + 1).join(' '), half, 0);
    assert.ok(r, `${lang}: found`);
    assert.strictEqual(r.next, tokens.length, `${lang}: at the end`);
  }
  VT.setLanguage('sr');
});

test('letters that come back spelled differently are the same', () => {
  assert.strictEqual(VT.normalize('Łódź'), VT.normalize('Lodz'));
  assert.strictEqual(VT.normalize('kapı'), VT.normalize('kapi'));
  assert.strictEqual(VT.normalize('İstanbul'), 'istanbul');
  assert.strictEqual(VT.normalize('ΛΌΓΟΣ'), VT.normalize('λόγος'));
  assert.strictEqual(VT.normalize('щастя'), VT.normalize('щастя'.toUpperCase()));
  assert.strictEqual(VT.normalize('Ђорђе'), VT.normalize('Đorđe'));
  assert.strictEqual(VT.normalize('џеп'), VT.normalize('džep'));
});

test('a number written differently from the script does not stop following', () => {
  VT.setLanguage('de');
  const tokens = VT.tokenize('Heute haben wir dreißig Freiwillige, die jede Woche eine Mahlzeit kochen.');
  const t = new VT.Tracker(tokens);
  const r = t.hear('haben wir 30 Freiwillige die jede Woche', 1, 0);
  assert.ok(r);
  assert.strictEqual(r.next, tokens.indexOf('woche') + 1);
  VT.setLanguage('sr');
});
