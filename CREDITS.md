# Credits

The student created the original Ocean Eye project and its litter classifier. The Phase 1 integration, test workflow and code organization were prepared with Codex assistance. [Original project](https://github.com/veer123456789-create/ocean-eye) · [Published litter model](https://teachablemachine.withgoogle.com/models/dI3CEUEt1/)

The shoreline detector is the separate Ocean Eye Teachable Machine export trained in the side chat. Its model card documents the fitting pool, calibration, evaluation, public dataset sources and limitations. The training collection includes images from Spatial Envelope, MIT Places365 and TrashNet. [Shoreline model card](models/shoreline/MODEL-CARD.md)

## Sample photographs

These JPEGs are resized copies. The following credits and licenses apply to their corresponding files.

| File | Photographer | Source and license |
|---|---|---|
| `mandrem.jpg` | Vyacheslav Argenberg | [Mandrem Beach during the day](https://commons.wikimedia.org/wiki/File:Mandrem_Beach_during_the_day,_Mandrem,_Goa,_India.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `scattered.jpg` | Hillary Daniels | [Polluted Beach](https://commons.wikimedia.org/wiki/File:Polluted_Beach.jpg) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `fort.jpg` | 808 Mālama pono | [Paper and Plastic Garbage left on Fort De Russey Beach](https://commons.wikimedia.org/wiki/File:Paper_and_Plastic_Garbage_left_on_Fort_De_Russey_Beach.jpg) · [CC BY-SA 3.0, including the resized copy](https://creativecommons.org/licenses/by-sa/3.0/) |

## Software and imagery

- TensorFlow.js, Google and contributors. [Project](https://github.com/tensorflow/tfjs) · [Bundled license](vendor/TENSORFLOW-LICENSE.txt)
- Teachable Machine image library, Google Creative Lab and contributors. [Project](https://github.com/googlecreativelab/teachablemachine-community) · [Bundled license](vendor/TEACHABLE-MACHINE-LICENSE.txt)
- Leaflet 1.9.4, Vladimir Agafonkin and contributors. [Project](https://leafletjs.com/) · [Bundled license](vendor/leaflet/LICENSE)
- Satellite map tiles are served by Esri World Imagery. [Service](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer)

## Phase 2

The redesign, local incident store, demo review rules, and optional OpenRouter adapter were built with Codex assistance. The shoreline model is bundled. The litter model loads from the student’s published URL, with a bundled snapshot of that export for offline use. Live suggestions and triage use the model selected by the local server. The keyless demo uses a template and deterministic review rules.

The home photograph and Alibag sample show sunset at Alibag Beach. Credit Rishi Darak. The bundled image is resized and cropped for display. [Original photograph](https://commons.wikimedia.org/wiki/File:Alibaug_Beach.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The map opens near the camera location of [Vikas Rana’s Alibag Beach photograph](https://commons.wikimedia.org/wiki/File:Alibag_Beach_(4661925743).jpg).

The earlier design used high tide at Anjuna Beach. The interface crops it for display. Credit Jdhotre, [original photograph](https://commons.wikimedia.org/wiki/File:Goa_anjuna_beach_high_tide_image.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
