import { Language } from "./types";

export interface AppStrings {
  appName: string;
  nav: {
    home: string;
    reader: string;
    exam: string;
    wins: string;
    menuOpen: string;
    menuClose: string;
  };
  controls: {
    languageSwitchAria: string;
    reduceMotion: string;
    motionOn: string;
    motionOff: string;
    voiceAuto: string;
    voiceMuted: string;
    hearLabel: string;
    comfortBtn: string;
  };
  footer: string;
  setup: {
    stepLabel: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    fontNote: string;
    presetLabels: {
      "calm-cream": string;
      "airy-sage": string;
      "big-peach": string;
    };
    back: string;
    next: string;
    done: string;
    skip: string;
  };
  comfort: {
    title: string;
    shortHint: string;
    close: string;
    fontTitle: string;
    tintTitle: string;
    tints: {
      cream: string;
      sage: string;
      peach: string;
    };
    fontSize: string;
    letterSpacing: string;
    wordSpacing: string;
    lineSpacing: string;
    autoReadToggle: string;
    reduceMotionToggle: string;
    retakeSetup: string;
    resetDefault: string;
    savedNote: string;
  };
  home: {
    greetingTitle: string;
    greetingSub: string;
    startReading: string;
    examMode: string;
    myWins: string;
  };
  reader: {
    pageTitle: string;
    pageSubtitle: string;
    backToInput: string;
    editText: string;
    inputTabs: {
      paste: string;
      file: string;
      photo: string;
    };
    pasteLabel: string;
    pastePlaceholder: string;
    trySampleLabel: string;
    sampleShortTitle: string;
    sampleStoryTitle: string;
    startReadingBtn: string;
    uploadFileTitle: string;
    uploadFileHint: string;
    chooseFileBtn: string;
    takePhotoBtn: string;
    uploadPhotoBtn: string;
    photoHint: string;
    extractingLabel: string;
    reviewTitle: string;
    reviewHint: string;
    reviewConfirmBtn: string;
    reviewDiscardBtn: string;
    readingAreaLabel: string;
    listenControls: {
      readAloud: string;
      pause: string;
      resume: string;
      stop: string;
      speed: string;
      voice: string;
      voiceAuto: string;
      noVoiceHint: string;
      noHindiVoiceHint: string;
    };
    displayControls: {
      title: string;
      open: string;
      close: string;
      savedNote: string;
      bgTint: string;
      tints: {
        cream: string;
        sage: string;
        peach: string;
      };
      fontSize: string;
      letterSpacing: string;
      wordSpacing: string;
      lineSpacing: string;
      lineFocus: string;
      syllables: string;
      resetBtn: string;
    };
    wordCard: {
      hearWord: string;
      loading: string;
      tapHint: string;
      syllableTapHint: string;
      close: string;
    };
    rulerHint: string;
    retry: string;
  };
  placeholder: {
    examTitle: string;
    examBody: string;
    examNote: string;
    winsTitle: string;
    winsBody: string;
    goReader: string;
    goHome: string;
  };
  samples: {
    short: string;
    story: string;
  };
}

export const STRINGS: Record<Language, AppStrings> = {
  en: {
    appName: "LexiLens",
    nav: {
      home: "Home",
      reader: "Read",
      exam: "Exam",
      wins: "Wins",
      menuOpen: "Menu",
      menuClose: "Close",
    },
    controls: {
      languageSwitchAria: "Switch language",
      reduceMotion: "Motion",
      motionOn: "Motion on",
      motionOff: "Motion off",
      voiceAuto: "Voice on",
      voiceMuted: "Muted",
      hearLabel: "Read aloud",
      comfortBtn: "Comfort",
    },
    footer:
      "LexiLens is a reading support tool, not a diagnosis or a replacement for specialist help.",
    setup: {
      stepLabel: "Step",
      step1Title: "Pick language",
      step2Title: "Pick your font",
      step3Title: "Which is easiest to read?",
      fontNote:
        "There's no single best font. Choose the one that feels easiest to read.",
      presetLabels: {
        "calm-cream": "Calm Cream",
        "airy-sage": "Soft Sage",
        "big-peach": "Big Peach",
      },
      back: "Back",
      next: "Next",
      done: "Start",
      skip: "Skip",
    },
    comfort: {
      title: "Comfort",
      shortHint: "Changes apply everywhere right away.",
      close: "Done",
      fontTitle: "Font",
      tintTitle: "Color",
      tints: {
        cream: "Cream",
        sage: "Sage",
        peach: "Peach",
      },
      fontSize: "Text size",
      letterSpacing: "Letter space",
      wordSpacing: "Word space",
      lineSpacing: "Line space",
      autoReadToggle: "Read welcome aloud",
      reduceMotionToggle: "Reduce motion",
      retakeSetup: "Retake setup",
      resetDefault: "Reset to default",
      savedNote: "Saved automatically",
    },
    home: {
      greetingTitle: "Hi, I am Lexi.",
      greetingSub: "Pick a calm way to read today.",
      startReading: "Read",
      examMode: "Exam",
      myWins: "Wins",
    },
    reader: {
      pageTitle: "Read",
      pageSubtitle: "Paste, upload, or snap a page.",
      backToInput: "New",
      editText: "Edit",
      inputTabs: {
        paste: "Paste",
        file: "File",
        photo: "Photo",
      },
      pasteLabel: "Your text",
      pastePlaceholder: "Type or paste here...",
      trySampleLabel: "Try:",
      sampleShortTitle: "Short",
      sampleStoryTitle: "Story",
      startReadingBtn: "Read it",
      uploadFileTitle: "Add a file",
      uploadFileHint: "Pick a PDF or text file.",
      chooseFileBtn: "Pick file",
      takePhotoBtn: "Camera",
      uploadPhotoBtn: "Gallery",
      photoHint: "Take a clear photo of a page.",
      extractingLabel: "Reading page...",
      reviewTitle: "Check text",
      reviewHint: "Fix any word before reading.",
      reviewConfirmBtn: "Read it",
      reviewDiscardBtn: "Back",
      readingAreaLabel: "Reading text",
      listenControls: {
        readAloud: "Listen",
        pause: "Pause",
        resume: "Resume",
        stop: "Stop",
        speed: "Speed",
        voice: "Voice",
        voiceAuto: "Best voice",
        noVoiceHint: "No voice found on this browser.",
        noHindiVoiceHint: "Using default voice for Hindi.",
      },
      displayControls: {
        title: "Look",
        open: "Look",
        close: "Hide",
        savedNote: "Saved",
        bgTint: "Color",
        tints: {
          cream: "Cream",
          sage: "Sage",
          peach: "Peach",
        },
        fontSize: "Text size",
        letterSpacing: "Letter space",
        wordSpacing: "Word space",
        lineSpacing: "Line space",
        lineFocus: "Ruler",
        syllables: "Split",
        resetBtn: "Reset",
      },
      wordCard: {
        hearWord: "Hear",
        loading: "Finding meaning...",
        tapHint: "Tap any word to hear it.",
        syllableTapHint: "Tap any part to hear it.",
        close: "Close",
      },
      rulerHint: "Tap or move over a line.",
      retry: "Retry",
    },
    placeholder: {
      examTitle: "Exam Mode soon",
      examBody: "One calm question at a time.",
      examNote: "Reading help only. No answers.",
      winsTitle: "My Wins soon",
      winsBody: "Kind progress with no pressure.",
      goReader: "Read",
      goHome: "Home",
    },
    samples: {
      short:
        "Butterflies rest on warm garden leaves when the morning sun arrives. They fold their soft wings quietly and wait for a gentle breeze.",
      story:
        "Maya walked to the neighborhood library after school. She loved the quiet smell of old paper and the soft light near the window.\n\nHer teacher had shared a new idea about reading. Big words are simply smaller sounds sitting side by side. When Maya slowed down and listened carefully, every sentence started to feel like a friendly path.\n\nShe picked a book about oceans and stars, smiled at the librarian, and began reading one calm line at a time.",
    },
  },
  hi: {
    appName: "LexiLens",
    nav: {
      home: "होम",
      reader: "पढ़ें",
      exam: "परीक्षा",
      wins: "जीत",
      menuOpen: "मेनू",
      menuClose: "बंद",
    },
    controls: {
      languageSwitchAria: "भाषा बदलें",
      reduceMotion: "गति",
      motionOn: "गति चालू",
      motionOff: "गति बंद",
      voiceAuto: "आवाज़ चालू",
      voiceMuted: "चुप",
      hearLabel: "सुनें",
      comfortBtn: "आराम",
    },
    footer:
      "LexiLens केवल पढ़ने में सहायता करने वाला टूल है, यह निदान या विशेषज्ञ सहायता का विकल्प नहीं है।",
    setup: {
      stepLabel: "कदम",
      step1Title: "भाषा चुनें",
      step2Title: "अपना फ़ॉन्ट चुनें",
      step3Title: "कौन सा पढ़ने में सबसे आसान है?",
      fontNote:
        "कोई एक सबसे अच्छा फ़ॉन्ट नहीं होता। वही चुनें जो पढ़ने में सबसे आसान लगे।",
      presetLabels: {
        "calm-cream": "शांत क्रीम",
        "airy-sage": "हल्का सेज",
        "big-peach": "बड़ा पीच",
      },
      back: "पीछे",
      next: "आगे",
      done: "शुरू",
      skip: "छोड़ें",
    },
    comfort: {
      title: "आराम",
      shortHint: "हर बदलाव तुरंत पूरे ऐप पर लागू होता है।",
      close: "ठीक",
      fontTitle: "फ़ॉन्ट",
      tintTitle: "रंग",
      tints: {
        cream: "क्रीम",
        sage: "सेज",
        peach: "पीच",
      },
      fontSize: "अक्षर आकार",
      letterSpacing: "अक्षर दूरी",
      wordSpacing: "शब्द दूरी",
      lineSpacing: "लाइन दूरी",
      autoReadToggle: "स्वागत बोलकर सुनाएँ",
      reduceMotionToggle: "कम एनीमेशन",
      retakeSetup: "सेटअप फिर करें",
      resetDefault: "मूल रूप",
      savedNote: "अपने आप सेव होता है",
    },
    home: {
      greetingTitle: "नमस्ते, मैं लेक्सी हूँ।",
      greetingSub: "आज आराम से पढ़ें।",
      startReading: "पढ़ें",
      examMode: "परीक्षा",
      myWins: "जीत",
    },
    reader: {
      pageTitle: "पढ़ें",
      pageSubtitle: "लिखें, फ़ाइल चुनें या फोटो लें।",
      backToInput: "नया",
      editText: "बदलें",
      inputTabs: {
        paste: "लिखें",
        file: "फ़ाइल",
        photo: "फोटो",
      },
      pasteLabel: "आपका टेक्स्ट",
      pastePlaceholder: "यहाँ लिखें या पेस्ट करें...",
      trySampleLabel: "उदाहरण:",
      sampleShortTitle: "छोटा",
      sampleStoryTitle: "कहानी",
      startReadingBtn: "पढ़ें",
      uploadFileTitle: "फ़ाइल चुनें",
      uploadFileHint: "PDF या टेक्स्ट फ़ाइल चुनें।",
      chooseFileBtn: "फ़ाइल",
      takePhotoBtn: "कैमरा",
      uploadPhotoBtn: "गैलरी",
      photoHint: "पेज की साफ़ फोटो लें।",
      extractingLabel: "पेज पढ़ रहे हैं...",
      reviewTitle: "टेक्स्ट जाँचें",
      reviewHint: "पढ़ने से पहले कोई भी शब्द ठीक करें।",
      reviewConfirmBtn: "पढ़ें",
      reviewDiscardBtn: "पीछे",
      readingAreaLabel: "पढ़ने का टेक्स्ट",
      listenControls: {
        readAloud: "सुनें",
        pause: "रोकें",
        resume: "चलाएँ",
        stop: "बंद",
        speed: "गति",
        voice: "आवाज़",
        voiceAuto: "सही आवाज़",
        noVoiceHint: "इस ब्राउज़र में आवाज़ नहीं मिली।",
        noHindiVoiceHint: "डिफ़ॉल्ट आवाज़ उपयोग होगी।",
      },
      displayControls: {
        title: "सेटिंग",
        open: "सेटिंग",
        close: "छुपाएँ",
        savedNote: "सेव है",
        bgTint: "रंग",
        tints: {
          cream: "क्रीम",
          sage: "सेज",
          peach: "पीच",
        },
        fontSize: "अक्षर आकार",
        letterSpacing: "अक्षर दूरी",
        wordSpacing: "शब्द दूरी",
        lineSpacing: "लाइन दूरी",
        lineFocus: "लाइन",
        syllables: "अक्षर",
        resetBtn: "मूल रूप",
      },
      wordCard: {
        hearWord: "सुनें",
        loading: "अर्थ ढूँढ रहे हैं...",
        tapHint: "सुनने के लिए किसी शब्द पर टैप करें।",
        syllableTapHint: "सुनने के लिए किसी खंड पर टैप करें।",
        close: "बंद",
      },
      rulerHint: "किसी लाइन पर टैप करें।",
      retry: "फिर करें",
    },
    placeholder: {
      examTitle: "परीक्षा मोड जल्द",
      examBody: "एक समय में एक प्रश्न।",
      examNote: "केवल पढ़ने में मदद। उत्तर नहीं।",
      winsTitle: "मेरी जीत जल्द",
      winsBody: "बिना दबाव आपकी प्रगति।",
      goReader: "पढ़ें",
      goHome: "होम",
    },
    samples: {
      short:
        "सुबह की धूप निकलने पर तितलियाँ बगीचे की हरी पत्तियों पर बैठती हैं। वे अपने कोमल पंख धीरे से मोड़कर हल्की हवा का इंतज़ार करती हैं।",
      story:
        "मीरा स्कूल के बाद अपने पास के पुस्तकालय गई। उसे किताबों के पन्नों की शांत खुशबू और खिड़की के पास की हल्की रोशनी बहुत पसंद थी।\n\nउसकी शिक्षिका ने पढ़ने का एक नया तरीका बताया था। बड़े शब्द असल में छोटी-छोटी आवाज़ें हैं जो पास-पास बैठी हैं। जब मीरा ने धीरे और ध्यान से पढ़ा, तो हर वाक्य आसान लगने लगा।\n\nउसने तारों और समुद्र की एक कहानी चुनी और आराम से एक-एक पंक्ति पढ़ने लगी।",
    },
  },
};
