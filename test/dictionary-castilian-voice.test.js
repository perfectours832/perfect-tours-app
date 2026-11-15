'use strict';

// Spain's source-checked, Castilian-style Hebrew phonetics must not be paired
// with a Latin-American device voice. This is a technical safety test, NOT
// human certification of pronunciation or guaranteed device audio.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const files = [
  'destination-guides-data.js', 'destination-content-engine.js',
  'destination-country-reference.js', 'destination-catalog.js',
  'destination-hebrew-pronunciation.js', 'destination-phrase-library.js',
  'destination-speech.js', 'destination-guide.js'
];

function sandbox(voiceLang) {
  const context = vm.createContext({
    URL, AbortController, setInterval() { return 1; }, clearInterval() {},
    setTimeout() { return 1; }, clearTimeout() {}
  });
  for (const file of files) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, {filename:file});
  }
  const engine = context.DestinationSpeech;
  const observed = [], controllers = [];
  const voice = {lang:voiceLang, name:'Synthetic voice', voiceURI:'test-voice'};
  const platform = {
    speechSynthesis: {
      getVoices() { return [voice]; }, speak() {}, cancel() {},
      addEventListener() {}, removeEventListener() {}
    },
    SpeechSynthesisUtterance: class {},
    setTimeout() { return 1; }, clearTimeout() {}
  };
  context.DestinationSpeech = {
    create(options) {
      observed.push(options);
      const controller = engine.create(options, platform);
      controllers.push(controller);
      return controller;
    }
  };
  return {context,observed,controllers};
}

function host() {
  const events = {};
  const document = {
    hidden:false, addEventListener() {}, removeEventListener() {},
    createElement() { return {className:'',textContent:''}; }
  };
  const list = {innerHTML:''};
  const element = {
    dataset:{}, classList:{add() {},remove() {}}, ownerDocument:document,
    innerHTML:'', setAttribute() {}, removeAttribute() {},
    addEventListener(type, callback) {events[type]=callback;},
    removeEventListener() {}, querySelectorAll() {return [];},
    querySelector(selector) {return selector==='[data-dg-phrase-list]' ? list : null;}
  };
  return {element,events,list};
}

test('Spain only uses an actual es-ES voice and never labels an es-MX voice as Castilian', () => {
  for (const [deviceLocale,expected] of [['es-MX',false],['es-ES',true],['en-US',false]]) {
    const {context,observed,controllers} = sandbox(deviceLocale);
    const g = context.DestinationCatalog.get('ES');
    const {element,events} = host();
    const mounted = context.DestinationGuide.mount(element,{trip:{destination:g.names.he},language:'he'});
    assert.equal(observed.length,1);
    assert.equal(observed[0].languageCode,'es');
    assert.equal(observed[0].locale,'es-ES');
    assert.deepEqual(Array.from(observed[0].allowedVoiceLocales),['es-ES']);
    assert.equal(controllers[0].supports({native:'gracias',languageCode:'es'}),expected,deviceLocale);
    assert.match(element.innerHTML,/גְרַתְיָאס/,'Hebrew reading aid stays unchanged');
    events.change({target:{value:'ca',matches:selector=>selector==='[data-dg-language]'}});
    events.change({target:{value:'es',matches:selector=>selector==='[data-dg-language]'}});
    assert.deepEqual(Array.from(observed.at(-1).allowedVoiceLocales),['es-ES'],
      'Returning to Castilian must retain the rule');
    mounted.destroy();
  }
});

test('the Spain-only audio safety rule does not restrict Latin-American Spanish guides', () => {
  const {context,observed,controllers}=sandbox('es-MX');
  const mexico=context.DestinationCatalog.get('MX');
  const {element}=host();
  const mounted=context.DestinationGuide.mount(element,{trip:{destination:mexico.names.he},language:'he'});
  assert.equal(observed[0].languageCode,'es');
  assert.equal(observed[0].allowedVoiceLocales,undefined);
  assert.equal(controllers[0].supports({native:'gracias',languageCode:'es'}),true);
  mounted.destroy();
});
