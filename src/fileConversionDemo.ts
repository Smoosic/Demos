import { Smo } from '../index';
import { SmoMode, SuiApplication, SmoScore } from 'smoosic';
import { finishQUnit } from './demoStatus';

declare var $: any;
/**
 * This demo loads some files and converts between midi, musicxml and smo.  The files are copies
 * of ones in https://smoosic.github.io/SmoScores, kept in ../scores so the tests run offline.
 */
export class fileConversionApp {
  static scorePath = '../scores/hymns/Precious Lord.smz';
  static midiTiesPath = '../scores/miditest/ties.mid';
  static midiTripletPath = '../scores/miditest/triplet.mid';
  static midiKeyPath = '../scores/miditest/keytime.mid';
  static async run() {
    // Create the DOM scaffolding
    const domContainer = document.getElementById('smoo');    
    if (!domContainer) {
      throw('No element for Smoosic!');
    }
    
    const mode: SmoMode = 'application';
    const config = { mode, domContainer };
    const application = await Smo.SuiApplication.configure(config);
    await fileConversionApp.tester(application);
    return application;
  }
  static async tester(application: SuiApplication) {
    const view = application.view!;
    QUnit.module('load', (hooks) => {
      hooks.before(async () => {
        await view.loadRemoteScore(fileConversionApp.scorePath);
        await view.renderPromise();    
      });
      QUnit.test('load', assert => {
        assert.equal(view.score.staves[0].measures.length, 17);
        assert.equal($('#smoo .vf-annotation').length, 82);
      });
    });
    QUnit.module('convert xml', (hooks) => {
      hooks.before(async () => {
        await view.loadRemoteScore(fileConversionApp.scorePath);
        await view.renderPromise();    
        const xml = Smo.SmoToXml.convert(view.score);
        const newScore = Smo.XmlToSmo.convert(xml);
        await view.changeScore(newScore);  
      });
      QUnit.test('load converted Xml', assert => {
        assert.equal(view.score.staves[0].measures.length, 17);
        assert.equal($('#smoo .vf-annotation').length, 82);
      });  
    });
    QUnit.module('convert midi', (hooks) => {
      let midiData = new Smo.SuiXhrLoader(fileConversionApp.midiTiesPath);
      let midiScore: SmoScore | null = null;
      hooks.before(async() => {
        await midiData.loadAsync();
        midiScore = (new Smo.MidiToSmo(Smo.parseMidi(midiData.value), 1024)).convert();
        await view.changeScore(midiScore);    
      });
      QUnit.test('loadMidi1', assert => {
        assert.notEqual(midiScore, null);
        if (midiScore) {
          assert.equal(midiScore.staves[0].getTiesEndingAt({ staff: 0, measure: 1, voice: 0, tick: 0, pitches: [] }).length, 1);
        }
      });
    });
    QUnit.module('load midi key signature', (hooks) => {
      const midiData = new Smo.SuiXhrLoader(fileConversionApp.midiKeyPath);
      let midiScore: SmoScore | null = null;
      hooks.before(async() => {
        await midiData.loadAsync();
        midiScore = (new Smo.MidiToSmo(Smo.parseMidi(midiData.value), 1024)).convert();
        await view.changeScore(midiScore);  
      });
      QUnit.test('loadMidi2', assert => {
        assert.notEqual(midiScore, null);
        if (midiScore) {
          assert.equal(midiScore.staves.length, 2);
          assert.equal(midiScore.staves[0].measures[0].keySignature, 'eb');
        }
      });
    });
    QUnit.module('load midi tuplet', (hooks) => {
      const midiData = new Smo.SuiXhrLoader(fileConversionApp.midiTripletPath);
      let midiScore: SmoScore | null = null;
      hooks.before(async() => {
        await midiData.loadAsync();
        midiScore = (new Smo.MidiToSmo(Smo.parseMidi(midiData.value), 1024)).convert();
        await view.changeScore(midiScore);  
      });
      QUnit.test('loadMidi3', assert => {
        assert.notEqual(midiScore, null);
        if (midiScore) {
          assert.equal(midiScore.staves[0].measures[0].tupletTrees.length, 1);
        }
      });
    });
    finishQUnit(QUnit);
    QUnit.start();
  }
}
