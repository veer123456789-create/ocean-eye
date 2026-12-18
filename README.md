# Ocean Eye

A volunteer checks a coastal photo and reports litter. A coordinator reviews the evidence and assigns a demo cleanup team. Three hash routes share one browser’s IndexedDB. Both roles are available to the presenter on the same device.

## Start the demo

Extract the archive, open a terminal in the folder containing `index.html`, and run:

```sh
python3 serve.py
```

Open [Ocean Eye on port 8010](http://127.0.0.1:8010/). Python 3 and a modern browser are sufficient. Stop the server with Ctrl+C. Both model exports and the browser libraries ship with the app. Contributor tries the [student’s published litter model](https://teachablemachine.withgoogle.com/models/dI3CEUEt1/) first. If a model download fails or times out after 15 seconds, the scanner uses the bundled copy and shows which model switched. To rehearse offline, disconnect from the internet, keep the local Python server running, open Contributor and scan **Beach litter**. Classification and volunteer retraining work locally. Live OpenRouter requests and satellite tiles need internet access.

**Configuration → Model sources** shows both prefilled model folders. For the standard demo, open Contributor directly. To change a source, enter a Teachable Machine image export folder URL and choose **Use these models**. The host must serve `model.json`, `metadata.json` and the weight files listed in the model, and permit browser requests from your site. The app checks the labels and image size. Overrides apply to this browser. **Restore defaults → Use these models** switches back. Saved litter feedback is associated with the source URL and its export timestamp.

## A two-minute Alibag demo

1. On **Home**, choose **Report an incident**. The field desk opens **Check photo** with a practice litter image. **Try another sample photo** also includes a real Alibag sunset and a bottle close-up. A practice image can be used with a fictional incident location for the demo.
2. Once both checks pass and litter is detected, choose **Continue to report**. Type “I picked up some bottles” and choose **Alibag Beach entrance** as the demo landmark. For an exact location, use GPS or drop and confirm a pin. Leave the remaining litter status as **Unsure** and submit.
3. **My receipts** opens automatically. When asked if litter remains, choose **Yes** and reply “More bottles by the entrance.”
4. In **Coordinator → Needs action**, read the evidence and choose **Alibag Beach Team → Approve & assign team**. Find the assignment under **Assigned or closed**. **All reports** includes cases waiting for the volunteer.
5. Return to **Contributor → My receipts** to show the timestamped assignment. Refresh to show that it is saved. A demo team is a fictional crew.

**Other checks.** Submit another report with **No, everything was collected** to see the **Closed** outcome. Try **Bottle close-up** to see the shoreline gate stop submission. A negative or uncertain volunteer review closes the report form. Try camera capture, a GPS denial followed by a manual pin, and the editable email and copy actions. The project helpline opens the device dialer. The student should confirm the project contacts before publishing.

## Connect your OpenRouter key

On any copy of the site, including GitHub Pages, open **Configuration**, paste an OpenRouter key and choose **Save key**. The key is stored in that browser’s local storage and sent directly from the browser to OpenRouter. Each visitor uses their own key. Never commit a key to the repository. Use a key with a low credit limit and remove it on shared devices. A key from a running live server takes priority over a browser key.

To keep the key out of the browser for local presentations, open a terminal opened in this project folder, run:

```sh
python3 serve.py --live --port 8011
```

Paste the key at the hidden terminal prompt and press Enter. Open [live Ocean Eye](http://127.0.0.1:8011/), choose **Contributor**, and look for **Suggest with AI** on the report step. The key stays in this running Python process and disappears when you stop it with Ctrl+C. If you already set `OPENROUTER_API_KEY` or `OPENROUTER_KEY`, the server uses that variable. Keep the key private and outside GitHub.

Port 8011 lets the live server run alongside the keyless demo on 8010. Each port has its own receipts and model feedback. To keep using records from 8010, stop the server on that port and run `python3 serve.py --live` there. GitHub Pages serves the keyless version until a visitor saves a key on Configuration. The optional server uses `openai/gpt-4o-mini` by default. You can set `OPENROUTER_MODEL` to another vision-capable chat model that supports JSON output.

**Suggest with AI** sends the displayed 224-pixel crop on click. The volunteer edits the result. Submitting sends the description, remaining-litter selection, location availability and any clarification to the review service. Keep the key in the server environment. The app stores its report evidence in the browser. [OpenRouter chat API](https://openrouter.ai/docs/api/reference/overview)

An API error sends the saved incident to **Needs review**. The coordinator can assign it, ask for details, or close it with a reason. To rehearse an outage in live mode, open the Contributor page, then use the browser network panel to block the local `/api/review` request before submitting. After an interrupted review, reopening the app’s Contributor or Coordinator page recovers a pending report for manual review after its 40-second deadline.

## Publish on GitHub Pages

Copy the contents of this folder, including `.nojekyll`, `models`, `assets`, `js`, `css`, `vendor` and `runtime-config.json`, into the student’s Pages publishing folder. Commit from the student’s account. Relative paths support repository subpaths. The static configuration selects the keyless demo. Visitors can turn on live AI with their own key on **Configuration**. Sharing one key with every visitor requires a separately hosted, access-controlled backend. Demo team assignment records a decision in IndexedDB. It does not notify a real team or sync accounts across devices.

## Explain it to a classmate

“The photo helps us spot litter. The volunteer tells us whether it still needs collecting. A coordinator uses both pieces of information to decide whether to send a team.”

| Part | How to explain it |
| --- | --- |
| HTML, CSS and JavaScript | HTML puts the photo and buttons on the page. CSS controls their layout and transitions. JavaScript makes a click run a scan or open the next step. The three views use plain browser code. |
| Teachable Machine and TensorFlow.js | We use two trained image classifiers. The first checks the shoreline. If it passes, the second looks for visible litter. TensorFlow.js runs them in the browser. The score under each completed check shows how strongly the model favors its prediction. |
| Volunteer review | A person can correct the litter label. JavaScript trains the final layer again using the saved examples. That changes future scores in this browser. To find out if it got better, test it on different photos. |
| Leaflet and GPS | GPS asks the device where it is. Leaflet draws the map so the volunteer can mark the exact beach spot, even when GPS fails. |
| IndexedDB | The browser keeps a small notebook of reports. Contributor and Coordinator read the same ticket, so assigning a team changes what the volunteer sees. |
| Python and OpenRouter | With a key, Python sends a request to an AI service. This is an API call. The AI can suggest wording and recommend follow-up. In the keyless demo, simple rules use the volunteer’s selected answer. A person makes the dispatch decision. |

Try explaining why two photos of the same bottles can lead to different decisions. If the bottles were collected after the photo, the coordinator can close the report.

## Code guide

| File | Purpose |
| --- | --- |
| `index.html`, `css/site.css`, `js/site.js` | Three responsive views, navigation and reduced-motion styling |
| `js/app.js`, `js/scanner.js` | Photo and camera input, 224-pixel crop, shoreline cutoff of 0.85, conditional litter scoring |
| `js/feedback.js`, `js/review-store.js` | Train the local litter head, persist labeled features, restore baseline |
| `js/reports.js`, `js/location.js`, `js/pin-picker.js` | Eligibility, evidence, location, submission, copy and email drafts |
| `js/incidents.js`, `js/workspace.js` | Revision-checked incident updates, receipts, filtering, team decisions |
| `js/agent.js`, `serve.py` | Demo routing, optional server-side OpenRouter requests, failure recovery |

Volunteer reviews change the litter classifier for this browser and origin. A score change on a reviewed image demonstrates training. Evaluate accuracy on separate labeled images. The shoreline gate can miss real beaches, including the Versova shoreline in its external evaluation. [Shoreline model card](models/shoreline/MODEL-CARD.md) · [Credits and licenses](CREDITS.md)
