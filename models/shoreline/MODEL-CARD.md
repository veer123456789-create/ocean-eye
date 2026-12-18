# Ocean Eye shoreline scene classifier

Google Teachable Machine image export, trained on 18 December 2026. The positive class is a visible coastal beach or shoreline. A scene with a lake, river, swimming pool, plain open ocean, isolated object or insufficient visual context belongs to the other class. Subtle photographs can be ambiguous even for human reviewers. The result describes visible scene context. Water quality, location, pollution severity and cleanup priority require other evidence.

## Training and evaluation

1,174 labeled images: 645 from MIT Places365, 457 from the Spatial Envelope collection, and 72 from TrashNet. Coastal candidates were visually reviewed and ambiguous candidates were excluded. Negative scene categories included inland water, sandy deserts, sandboxes, streets, rooms, pools, forests and object close-ups. A difference-hash filter removed 28 suspected duplicates, including mirror comparisons. The split grouped same-name Spatial Envelope photo series within each source-category-label bucket. It cannot rule out overlap in pretraining, geographic locations, photographers or all near-duplicates.

The Teachable Machine image editor received **828 fitting-pool images** (259 shoreline and 569 other). It managed its own internal training split. No calibration, test or external challenge photo was supplied to the editor. Training used the standard image project's MobileNet transfer-learning pipeline and the editor's default training settings.

A separate calibration set contained 50 shorelines and 109 other images. We tried fixed acceptance thresholds of 0.50, 0.60, 0.70, 0.80, 0.85, 0.90, 0.95, 0.975, 0.99, 0.995, 0.999 and 1.0, choosing the one that passed the most shorelines with at most 5% false accepts on calibration. Ties prefer fewer false accepts, then the lower cutoff. The chosen **85%** cutoff passed 37/50 shorelines and 5/109 other images on calibration. Scores are model outputs, not calibrated probabilities of geographic location.

On 187 held-out photos, the shoreline model passed 45 of 59 shoreline views and blocked 118 of 128 other or insufficient-context views at the 85% cutoff. It missed 14 shorelines and passed 10 unsuitable views.

| Test measure | Result |
|---|---|
| Shoreline recall | 45/59 (76.3%) |
| Other-scene rejection | 118/128 (92.2%) |
| False accepts | 10/128 (7.8%) |
| Overall agreement on this mix | 163/187 (87.2%) |

The extra Ocean Eye challenge used ten public photos plus three synthetic controls, labeled by visible scene context. It passed four of six shoreline views and blocked all seven unsuitable inputs. The test used original image files. The four demo samples are resized for distribution, so their displayed scores can differ slightly.

The exported demo correctly skipped the earlier bottle close-up, flat blue and gray, and checkerboard probes. The model missed the Anjuna surf and Versova littered shoreline on the external test. Some inland water and open-water-like scenes passed. A volunteer should be able to provide a wider image when a legitimate beach is rejected. Gathering additional images of littered, rocky and monsoon-season local coasts is a useful next evaluation step.

## Using the export

The three files at the root are the original TensorFlow.js export downloaded from the Teachable Machine image editor. The ZIP holds the inference model. To use it in an existing website, serve these three files together under a directory such as `models/shoreline/`. Keep the separate original Ocean Eye litter model. Load both models once, then use the same scene check for uploads and camera frames. Clear any earlier litter result when the check fails.

```js
const shoreline = await tmImage.load(
  'models/shoreline/model.json',
  'models/shoreline/metadata.json'
);

async function checkPhoto(imageOrCanvas, litterModel) {
  const scene = await shoreline.predict(imageOrCanvas);
  const score = scene.find(p => p.className === 'Shoreline visible').probability;
  if (score < 0.85) return { status: 'Request wider photo', shorelineScore: score };
  const litter = await litterModel.predict(imageOrCanvas);
  return { status: 'Review litter prediction', shorelineScore: score, litter };
}
```

The companion standalone HTML includes the new scene model, the student's original litter model and a local TensorFlow.js runtime. It center-crops to 224 × 224. Test metrics cover only the first model. The second model does not measure water safety.

## Data, tools and credits

- [Oliva and Torralba, Spatial Envelope / 8 Scene Categories](https://people.csail.mit.edu/torralba/code/spatialenvelope/)
- [Zhou et al., Places: A 10 Million Image Database for Scene Recognition](https://github.com/CSAILVision/places365). The working subset came from the labeled 256px validation archive and was re-split for this two-class task.
- [Gary Thung and Mindy Yang, TrashNet](https://github.com/garythung/trashnet)
- [Google Teachable Machine image editor](https://teachablemachine.withgoogle.com/train/image) and [image library](https://github.com/googlecreativelab/teachablemachine-community/tree/master/libraries/image)
- [Student's original Ocean Eye litter model](https://teachablemachine.withgoogle.com/models/dI3CEUEt1/)
- Prepared with Codex assistance for hackathon evaluation. Credit the public datasets, student model, Teachable Machine, and AI assistance in the presentation.
- The manifest lists source filenames, assigned labels and splits. Dataset photographs are not redistributed in this export.
