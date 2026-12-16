import { Language, ProductId } from '@krishi/shared';

export const FARMER_COLORS = {
  goldBg: '#F6DC78',
  goldSoft: '#FDF2C4',
  goldBorder: '#EAD068',
  bellDot: '#D95338',
} as const;

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

export function toBnDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

export function formatFarmerNumber(value: number, lang: Language): string {
  const formatted = value.toLocaleString('en-US');
  return lang === 'bn' ? toBnDigits(formatted) : formatted;
}

export function formatFarmerCurrency(value: number, lang: Language): string {
  return `৳${formatFarmerNumber(value, lang)}`;
}

export type FarmerView =
  | 'register'
  | 'home'
  | 'add_harvest'
  | 'orders'
  | 'money'
  | 'help';

export type OrdersSubTab = 'new' | 'prepare' | 'handover' | 'all';

export type HarvestDraft = {
  id: string;
  productId: ProductId;
  crop: string;
  cropBn: string;
  kg: number;
  pricePerKg: number;
  quote: string;
  quoteBn: string;
};

export type ListedHarvest = HarvestDraft & {
  hasPhoto: boolean;
  photoUri?: string;
  listedAt: string;
};

export const FEATURED_DRIVER_PHONE = '+8801711001024';

export type FarmerCopy = {
  registration: {
    brand: string;
    title: string;
    skipBtn: string;
    privacyNote: string;
    helperBottom: string;
    listeningCta: string;
    listeningSub: string;
    capturedLabel: string;
    doneBtn: string;
    locationDetecting: string;
    locationTracking: string;
    simBadge: string;
    simCarrier: string;
    simNumber: string;
    useSimBtn: string;
    steps: {
      id: 'name' | 'mobile';
      pill: string;
      question: string;
      hint: string;
      cta: string;
      sampleValue: string;
      speechPrompt: string;
      capturedSpeech: string;
    }[];
  };
  home: {
    welcome: string;
    defaultFarmerName: string;
    editProfileHint: string;
    newOrderBadge: (count: number) => string;
    needCropTitle: string;
    needCropWeight: string;
    pickupTomorrow: string;
    viewDetails: string;
    newOrderSpeech: string;
    sellCropTitle: string;
    sellCropSub: string;
    savedMoneyLabel: string;
    savedMoneyAmount: string;
    harvestAddedChip: (kg: string, crop: string) => string;
    nextTaskHeading: string;
    nextTaskTitle: string;
    nextTaskPreparedTitle: string;
    nextTaskDoneTitle: string;
    nextTaskSub: string;
    nextTaskPreparedSub: string;
    nextTaskDoneSub: string;
    marketRatesTitle: string;
    marketRatesHint: string;
  };
  addHarvest: {
    title: string;
    subtitle: string;
    youSaid: string;
    addPhoto: string;
    photoAdded: string;
    harvestedToday: string;
    rateLabel: (price: string) => string;
    kgUnit: string;
    retryVoice: string;
    confirmBtn: string;
    warningNote: string;
    confirmedSpeech: (kg: string, crop: string) => string;
    photoAddedSpeech: string;
  };
  ordersTabs: {
    new: string;
    prepare: string;
    handover: string;
    all: string;
  };
  newOrder: {
    title: string;
    subtitle: string;
    listenOrder: string;
    cropName: string;
    weight: string;
    ratePerKg: string;
    youWillGet: string;
    payoutAmount: string;
    pickupWhenTitle: string;
    pickupWhenSub: string;
    buyerWhereTitle: string;
    buyerWhereSub: string;
    acceptBtn: string;
    declineBtn: string;
    reassurance: string;
    declinedTitle: string;
    declinedSub: string;
    undoBtn: string;
    acceptedBadge: string;
    goPrepareBtn: string;
    fullSpeech: string;
    acceptedSpeech: string;
    declinedSpeech: string;
  };
  prepare: {
    title: string;
    subtitle: string;
    vanArrivesLabel: string;
    vanArrivesTime: string;
    crateSummaryTitle: string;
    crateSummarySub: string;
    check1: string;
    check2: string;
    driverNameRole: string;
    driverVehiclePlace: string;
    driverCallNote: string;
    readyBtn: string;
    readyDoneBtn: string;
    callDriverBtn: string;
    goHandoverBtn: string;
    speech: string;
    readySpeech: string;
  };
  handover: {
    title: string;
    subtitle: string;
    driverTitle: string;
    driverSub: string;
    crateInfo: string;
    totalWeight: string;
    lotCode: string;
    qrNote: string;
    sampleQr: string;
    check1: string;
    check2: string;
    confirmBtn: string;
    confirmedBtn: string;
    warnNote: string;
    viewMoneyBtn: string;
    speech: string;
    doneSpeech: string;
  };
  money: {
    tabOrder: string;
    tabWeek: string;
    title: string;
    subtitleOrder: string;
    subtitleWeek: string;
    receivedLabel: string;
    receivedAmount: string;
    creditedNote: string;
    calcRow: string;
    calcVal: string;
    damagedRow: string;
    damagedVal: string;
    ratingRow: string;
    ratingVal: string;
    deductTitle: string;
    deductBody: string;
    deductLink: string;
    disputeBtn: string;
    speech: string;
  };
  help: {
    listeningTitle: string;
    idleTitle: string;
    subtitle: string;
    speakPrompt: string;
    listeningPrompt: string;
    youSaidLabel: string;
    youSaidQuote: string;
    replyLabel: string;
    replyText: string;
    disputeCta: string;
    disputeDoneCta: string;
    humanCta: string;
    disputeDone: string;
    faqTitle: string;
  };
};

export const FARMER_COPY: Record<Language, FarmerCopy> = {
  bn: {
    registration: {
      brand: 'অঙ্কুর',
      title: 'চলুন পরিচিত হই',
      skipBtn: 'এগিয়ে যান',
      privacyNote: 'আপনার কথা শুধু নিবন্ধনের কাজে ব্যবহার হবে।',
      helperBottom: 'ভয়েসের সাহায্যে নিবন্ধন করুন',
      listeningCta: 'শুনছি... কথা বলুন',
      listeningSub: 'থামাতে আবার চাপ দিন',
      capturedLabel: 'সংরক্ষিত তথ্য',
      doneBtn: 'বাড়িতে যান',
      locationDetecting: 'অবস্থান শনাক্ত হচ্ছে...',
      locationTracking: 'লাইভ লোকেশন চালু',
      simBadge: 'বর্তমান মোবাইল সিম',
      simCarrier: 'সিম ১ • গ্রামীণফোন',
      simNumber: '০১৭০০-০০০০০০',
      useSimBtn: 'এই সিম ব্যবহার করুন',
      steps: [
        {
          id: 'name',
          pill: '১ নাম',
          question: 'আপনার নাম কী?',
          hint: 'মাইকে চাপ দিয়ে আপনার নাম বলুন। লিখতে বা পড়তে হবে না।',
          cta: 'চাপ দিয়ে নাম বলুন',
          sampleValue: '',
          speechPrompt: 'আপনার নাম কী? মাইকে চাপ দিয়ে সহজভাবে আপনার নাম বলুন।',
          capturedSpeech: 'ধন্যবাদ! এবার আপনার মোবাইল সিম নিশ্চিত করুন।',
        },
        {
          id: 'mobile',
          pill: '২ মোবাইল',
          question: 'আপনার মোবাইল নম্বর',
          hint: 'বর্তমান সিমটি স্বয়ংক্রিয়ভাবে পাওয়া গেছে, অথবা চাইলে মুখে বলুন।',
          cta: 'অথবা মাইকে অন্য নম্বর বলুন',
          sampleValue: '',
          speechPrompt: 'আপনার বর্তমান সিম ব্যবহার করুন অথবা অন্য মোবাইল নম্বর বলুন।',
          capturedSpeech: 'নিবন্ধন সম্পন্ন হয়েছে! অঙ্কুরে স্বাগতম।',
        },
      ],
    },
    home: {
      welcome: 'স্বাগতম,',
      defaultFarmerName: 'কৃষক',
      editProfileHint: 'প্রোফাইল ও নিবন্ধন',
      newOrderBadge: (count: number) => `${toBnDigits(count)}টি নতুন অর্ডার`,
      needCropTitle: 'টমেটো লাগবে',
      needCropWeight: '৫০ কেজি',
      pickupTomorrow: 'নির্ধারিত সময়ে গাড়ি আসবে',
      viewDetails: 'বিস্তারিত দেখুন',
      newOrderSpeech:
        '১টি নতুন অর্ডার এসেছে। ৫০ কেজি টমেটো লাগবে। কাল সকাল ৮টায় গাড়ি আসবে।',
      sellCropTitle: 'ফসল বিক্রি',
      sellCropSub: 'কী আছে বলুন',
      savedMoneyLabel: 'জমা টাকা',
      savedMoneyAmount: '৳১,৯২০',
      harvestAddedChip: (kg: string, crop: string) =>
        `✓ ${kg} কেজি ${crop} বিক্রির জন্য যোগ হয়েছে`,
      nextTaskHeading: 'পরবর্তী কাজ',
      nextTaskTitle: 'পণ্য গাড়িতে দিন',
      nextTaskPreparedTitle: 'গাড়ির জন্য পণ্য প্রস্তুত',
      nextTaskDoneTitle: 'পণ্য বুঝিয়ে দেওয়া হয়েছে',
      nextTaskSub: '১ ঘণ্টা পর • ৫০ কেজি টমেটো',
      nextTaskPreparedSub: 'চালক রাশেদ আসছেন • QR কোড মিলিয়ে নিন',
      nextTaskDoneSub: 'অর্ডার #১০২৪ সম্পন্ন • টাকা বিকাশে জমা',
      marketRatesTitle: 'আজকের ফসল (১, ২, ৩, ৪)',
      marketRatesHint: 'দাম শুনতে ছবিতে চাপ দিন',
    },
    addHarvest: {
      title: 'কী বিক্রি করবেন?',
      subtitle: 'বলে বা ছবি দিয়ে যোগ করুন',
      youSaid: 'আপনি বলেছেন',
      addPhoto: 'ছবি দিন',
      photoAdded: 'ছবি যোগ হয়েছে',
      harvestedToday: 'আজ তোলা',
      rateLabel: (price: string) => `দাম ${price} / কেজি`,
      kgUnit: 'কেজি',
      retryVoice: 'ভুল হয়েছে? আবার বলুন',
      confirmBtn: 'ঠিক আছে, যোগ করুন',
      warningNote: 'নিশ্চিত না করলে ফসল যোগ হবে না',
      confirmedSpeech: (kg: string, crop: string) =>
        `${kg} কেজি ${crop} বিক্রির তালিকায় যোগ করা হয়েছে।`,
      photoAddedSpeech: 'ফসলের ছবি যোগ করা হয়েছে।',
    },
    ordersTabs: {
      new: 'নতুন',
      prepare: 'প্রস্তুত',
      handover: 'বুঝিয়ে দিন',
      all: 'সব',
    },
    newOrder: {
      title: 'নতুন অর্ডার এসেছে',
      subtitle: 'গ্রহণ করার আগে শুনে নিন',
      listenOrder: 'অর্ডারটি শুনুন',
      cropName: 'টমেটো',
      weight: '৫০ কেজি',
      ratePerKg: '৳৪০ / কেজি',
      youWillGet: 'আপনি পাবেন',
      payoutAmount: '৳২,০০০',
      pickupWhenTitle: 'নির্ধারিত সময়ে পণ্য নেবে',
      pickupWhenSub: 'চালক আপনার খামারে আসবেন',
      buyerWhereTitle: 'সবুজ বাজার, বগুড়া',
      buyerWhereSub: 'খামার থেকে ১২ কিলোমিটার দূর',
      acceptBtn: 'হ্যাঁ, দেব',
      declineBtn: 'পারব না',
      reassurance: 'না বললে কোনো টাকা কাটা হবে না',
      declinedTitle: 'এই অর্ডারটি বাদ দেওয়া হয়েছে',
      declinedSub: 'চাইলে আবার অর্ডারটি ফিরিয়ে নিতে পারবেন।',
      undoBtn: 'ফিরিয়ে আনুন',
      acceptedBadge: 'অর্ডার গ্রহণ করা হয়েছে • এখন পণ্য প্রস্তুত করুন',
      goPrepareBtn: 'পণ্য প্রস্তুত ধাপে যান',
      fullSpeech:
        'নতুন অর্ডার। সবুজ বাজার, বগুড়া থেকে ৫০ কেজি টমেটো চেয়েছে। কেজি ৪০ টাকা দরে আপনি পাবেন ২,০০০ টাকা। কাল সকাল ৮টায় চালক খামার থেকে পণ্য নেবেন।',
      acceptedSpeech:
        'অর্ডার গ্রহণ করা হয়েছে। এখন ১০ কেজি করে ৫টি ক্রেটে টমেটো প্রস্তুত করুন।',
      declinedSpeech: 'অর্ডার বাদ দেওয়া হয়েছে। কোনো টাকা কাটা হবে না।',
    },
    prepare: {
      title: 'পণ্য প্রস্তুত করুন',
      subtitle: 'চলমান অর্ডার সময়সূচি',
      vanArrivesLabel: 'গাড়ি আসবে',
      vanArrivesTime: 'নির্ধারিত সময়',
      crateSummaryTitle: '৫০ কেজি টমেটো',
      crateSummarySub: '১০ কেজি করে ৫টি ক্রেট',
      check1: 'পচা বা নরম টমেটো আলাদা রাখুন',
      check2: 'মজবুত ক্রেটে সাবধানে ভরুন',
      driverNameRole: 'রাশেদ • আপনার চালক',
      driverVehiclePlace: 'পিকআপ ভ্যান • বগুড়া',
      driverCallNote: 'আগে ফোন করে আসবেন',
      readyBtn: 'পণ্য প্রস্তুত আছে',
      readyDoneBtn: 'পণ্য প্রস্তুত সম্পন্ন ✓',
      callDriverBtn: 'চালককে ফোন করুন',
      goHandoverBtn: 'বুঝিয়ে দেওয়ার ধাপে যান',
      speech:
        'কাল সকাল ৮টায় গাড়ি আসবে। ৫০ কেজি টমেটো ১০ কেজি করে ৫টি ক্রেটে ভরুন। পচা বা নরম টমেটো আলাদা রাখুন। আপনার চালক রাশেদ আসার আগে ফোন করবেন।',
      readySpeech:
        'দারুণ! পণ্য প্রস্তুত হিসেবে চিহ্নিত হয়েছে। চালক এলে পণ্য বুঝিয়ে দিন।',
    },
    handover: {
      title: 'পণ্য বুঝিয়ে দিন',
      subtitle: 'অর্ডার #১০২৪ • ট্র্যাকিং চালু',
      driverTitle: 'রাশেদ এসে গেছেন',
      driverSub: 'পণ্য ও ওজন মিলিয়ে নিন',
      crateInfo: 'টমেটো • ৫ ক্রেট',
      totalWeight: 'মোট ৫০ কেজি',
      lotCode: 'লট: FS-1024-01',
      qrNote: 'কোডে খামারের পরিচয় থাকবে',
      sampleQr: 'নমুনা কিউআর',
      check1: 'ওজন ও পণ্যের ছবি রাখা হয়েছে',
      check2: 'চালক ৫টি ক্রেটে কোড লাগিয়েছেন',
      confirmBtn: 'সব ঠিক, পণ্য দিলাম',
      confirmedBtn: 'পণ্য বুঝিয়ে দেওয়া হয়েছে ✓',
      warnNote: 'পণ্য না দিয়ে এই বাটনে চাপ দেবেন না',
      viewMoneyBtn: 'টাকার হিসাব দেখুন',
      speech:
        'চালক রাশেদ এসে গেছেন। ৫ ক্রেটে মোট ৫০ কেজি টমেটো ওজন মিলিয়ে পণ্য দিন।',
      doneSpeech:
        'পণ্য বুঝিয়ে দেওয়া সম্পন্ন হয়েছে। কিছুক্ষণের মধ্যে টাকা চলে আসবে।',
    },
    money: {
      tabOrder: 'এই অর্ডার',
      tabWeek: 'এই সপ্তাহ',
      title: 'আমার টাকা',
      subtitleOrder: 'আপনার হিসাব, সহজ ভাষায়',
      subtitleWeek: 'সাপ্তাহিক আয়-ব্যয়ের হিসাব',
      receivedLabel: 'এই অর্ডারে পেয়েছেন',
      receivedAmount: '৳১,৯২০',
      creditedNote: 'বিকাশে জমা হয়েছে • আজ, দুপুর ২টা',
      calcRow: '৫০ কেজি × ৳৪০',
      calcVal: '৳২,০০০',
      damagedRow: 'ক্ষতিগ্রস্ত পণ্য • ২ কেজি',
      damagedVal: '-৳৮০',
      ratingRow: 'দোকানের রেটিং',
      ratingVal: '৪ / ৫',
      deductTitle: '৮০ টাকা কেন কাটা হলো?',
      deductBody:
        'দোকানে ২ কেজি নরম টমেটো পাওয়া গেছে। এই পণ্যের টাকা কাটা হয়েছে।',
      deductLink: 'শুনুন বা ক্ষতির ছবি দেখুন',
      disputeBtn: 'কাটতি ঠিক নয়? অভিযোগ করুন',
      speech:
        'এই অর্ডারে আপনি ১,৯২০ টাকা বিকাশে পেয়েছেন। ২,০০০ টাকার মধ্যে ২ কেজি নরম টমেটোর জন্য ৮০ টাকা কাটা হয়েছে।',
    },
    help: {
      listeningTitle: 'আমি শুনছি...',
      idleTitle: 'আমি শুনছি...',
      subtitle: 'আপনার অঙ্কুর',
      speakPrompt: 'বলুন, আমি শুনছি',
      listeningPrompt: 'আপনার কথা শোনা হচ্ছে...',
      youSaidLabel: 'আপনি বলেছেন',
      youSaidQuote: '“আমার টাকা কম কেন?”',
      replyLabel: 'অঙ্কুর',
      replyText:
        '২ কেজি টমেটোর জন্য ৮০ টাকা কাটা হয়েছে। আপনি কি এই কাটতি নিয়ে অভিযোগ করতে চান?',
      disputeCta: 'হ্যাঁ, অভিযোগ করব',
      disputeDoneCta: 'অভিযোগ জমা হয়েছে ✓',
      humanCta: 'মানুষের সাথে কথা বলুন',
      disputeDone:
        'অভিযোগ জমা হয়েছে। ১৫ মিনিটের মধ্যে আমাদের কর্মী কল করবেন।',
      faqTitle: 'সাধারণ জিজ্ঞাসা',
    },
  },

  en: {
    registration: {
      brand: 'Ankur',
      title: "Let's get acquainted",
      skipBtn: 'Skip',
      privacyNote: 'Your voice is only used to complete your registration.',
      helperBottom: 'Register with voice assistance',
      listeningCta: 'Listening... speak now',
      listeningSub: 'Tap again to stop',
      capturedLabel: 'Saved',
      doneBtn: 'Go to Home',
      locationDetecting: 'Detecting location...',
      locationTracking: 'Live GPS tracking active',
      simBadge: 'Current Mobile SIM',
      simCarrier: 'SIM 1 • Grameenphone',
      simNumber: '01700-000000',
      useSimBtn: 'Use this SIM',
      steps: [
        {
          id: 'name',
          pill: '1 Name',
          question: 'What is your name?',
          hint: 'Tap the mic and say your name. No typing or reading needed.',
          cta: 'Tap to say your name',
          sampleValue: '',
          speechPrompt: 'What is your name? Tap the mic and speak naturally.',
          capturedSpeech: 'Thank you! Next, confirm your mobile SIM.',
        },
        {
          id: 'mobile',
          pill: '2 Mobile',
          question: 'Your mobile number',
          hint: 'Your current SIM is selected by default, or speak another number.',
          cta: 'Or tap mic to say another number',
          sampleValue: '',
          speechPrompt: 'Confirm your current SIM or say another mobile number.',
          capturedSpeech: 'Registration complete! Welcome to Ankur.',
        },
      ],
    },
    home: {
      welcome: 'Welcome,',
      defaultFarmerName: 'Farmer',
      editProfileHint: 'Profile & registration',
      newOrderBadge: (count: number) => `${count} New Order${count > 1 ? 's' : ''}`,
      needCropTitle: 'Tomatoes needed',
      needCropWeight: '50 kg',
      pickupTomorrow: 'Pickup van arrives at scheduled time',
      viewDetails: 'View Details',
      newOrderSpeech:
        'You have 1 new order for 50 kg tomatoes. Pickup van arrives tomorrow at 8 AM.',
      sellCropTitle: 'Sell Crops',
      sellCropSub: 'Say what you have',
      savedMoneyLabel: 'Saved Money',
      savedMoneyAmount: '৳1,920',
      harvestAddedChip: (kg: string, crop: string) =>
        `✓ ${kg} kg ${crop} listed for buyers`,
      nextTaskHeading: 'Next Task',
      nextTaskTitle: 'Load Produce on Van',
      nextTaskPreparedTitle: 'Crates Ready for Pickup',
      nextTaskDoneTitle: 'Handover Completed',
      nextTaskSub: 'In 1 hour • 50 kg Tomato',
      nextTaskPreparedSub: 'Driver Rashed arriving • Match QR tags',
      nextTaskDoneSub: 'Order #1024 complete • Credited to bKash',
      marketRatesTitle: "Today's Farm Products",
      marketRatesHint: 'Tap a crop to hear price',
    },
    addHarvest: {
      title: 'What will you sell?',
      subtitle: 'Add by voice or photo',
      youSaid: 'You said',
      addPhoto: 'Add photo',
      photoAdded: 'Photo added',
      harvestedToday: 'Harvested today',
      rateLabel: (price: string) => `Rate ${price} / kg`,
      kgUnit: 'kg',
      retryVoice: 'Wrong? Say again',
      confirmBtn: 'Looks good, add it',
      warningNote: 'Harvest will not be listed unless confirmed',
      confirmedSpeech: (kg: string, crop: string) =>
        `${kg} kg of ${crop} has been added to your sell list.`,
      photoAddedSpeech: 'Produce photo attached.',
    },
    ordersTabs: {
      new: 'New',
      prepare: 'Prepare',
      handover: 'Handover',
      all: 'All',
    },
    newOrder: {
      title: 'New Order Arrived',
      subtitle: 'Listen before accepting',
      listenOrder: 'Listen to order',
      cropName: 'Tomato',
      weight: '50 kg',
      ratePerKg: '৳40 / kg',
      youWillGet: 'You will get',
      payoutAmount: '৳2,000',
      pickupWhenTitle: 'Pickup tomorrow at 8 AM',
      pickupWhenSub: 'Driver will come to your farm',
      buyerWhereTitle: 'Sobuj Bazar, Bogura',
      buyerWhereSub: '12 km from your farm',
      acceptBtn: 'Yes, I will sell',
      declineBtn: 'Cannot do',
      reassurance: 'No penalty or fee if you decline',
      declinedTitle: 'This order was declined',
      declinedSub: 'You can restore it anytime if plans change.',
      undoBtn: 'Restore Order',
      acceptedBadge: 'Order accepted • Prepare crates now',
      goPrepareBtn: 'Go to Prepare Step',
      fullSpeech:
        'New order from Sobuj Bazar, Bogura for 50 kg tomatoes at 40 taka per kg. Total payout 2,000 taka. Driver picks up tomorrow at 8 AM.',
      acceptedSpeech:
        'Order accepted. Please pack 50 kg tomatoes into 5 crates of 10 kg each.',
      declinedSpeech: 'Order declined. No money will be deducted.',
    },
    prepare: {
      title: 'Prepare Goods',
      subtitle: 'Active order schedule',
      vanArrivesLabel: 'Van arrives',
      vanArrivesTime: 'Scheduled time',
      crateSummaryTitle: '50 kg Tomato',
      crateSummarySub: '5 crates of 10 kg each',
      check1: 'Separate any soft or bruised tomatoes',
      check2: 'Pack carefully into sturdy crates',
      driverNameRole: 'Rashed • Your Driver',
      driverVehiclePlace: 'Pickup Van • Bogura',
      driverCallNote: 'Will call before arriving',
      readyBtn: 'Goods Are Ready',
      readyDoneBtn: 'Goods Marked Ready ✓',
      callDriverBtn: 'Call Driver',
      goHandoverBtn: 'Go to Handover Step',
      speech:
        'Your pickup van arrives tomorrow at 8 AM. Pack 50 kg tomatoes in 5 crates of 10 kg each, and separate soft tomatoes. Driver Rashed will call first.',
      readySpeech: 'Great! Goods marked ready. Hand over crates when Rashed arrives.',
    },
    handover: {
      title: 'Hand Over Goods',
      subtitle: 'Order #1024 • Tracking live',
      driverTitle: 'Rashed has arrived',
      driverSub: 'Match produce and weight',
      crateInfo: 'Tomato • 5 Crates',
      totalWeight: 'Total 50 kg',
      lotCode: 'Lot: FS-1024-01',
      qrNote: 'Code holds farm details',
      sampleQr: 'Sample QR',
      check1: 'Weight and produce photo saved',
      check2: 'Driver tagged all 5 crates',
      confirmBtn: 'All Good, Handed Over',
      confirmedBtn: 'Handover Completed ✓',
      warnNote: 'Do not tap before handing over goods',
      viewMoneyBtn: 'View Payment Account',
      speech:
        'Driver Rashed has arrived. Match 5 crates of 50 kg tomato and tap All Good.',
      doneSpeech: 'Goods handed over successfully. Payment is on the way.',
    },
    money: {
      tabOrder: 'This Order',
      tabWeek: 'This Week',
      title: 'My Money',
      subtitleOrder: 'Your account in simple words',
      subtitleWeek: 'Weekly earnings summary',
      receivedLabel: 'Received for this order',
      receivedAmount: '৳1,920',
      creditedNote: 'Credited to bKash • Today, 2:00 PM',
      calcRow: '50 kg × ৳40',
      calcVal: '৳2,000',
      damagedRow: 'Damaged goods • 2 kg',
      damagedVal: '-৳80',
      ratingRow: 'Store rating',
      ratingVal: '4 / 5',
      deductTitle: 'Why was ৳80 deducted?',
      deductBody:
        '2 kg soft tomatoes were found at the store. Payment for that produce was deducted.',
      deductLink: 'Listen or view damage photo',
      disputeBtn: 'Deduction unfair? Report',
      speech:
        'You received 1,920 taka in bKash. Out of 2,000 taka, 80 taka was deducted for 2 kg soft tomatoes.',
    },
    help: {
      listeningTitle: 'I am listening...',
      idleTitle: 'I am listening...',
      subtitle: 'Your Ankur',
      speakPrompt: 'Speak, I am listening',
      listeningPrompt: 'Listening to your voice...',
      youSaidLabel: 'You said',
      youSaidQuote: '"Why is my money less?"',
      replyLabel: 'Ankur',
      replyText:
        '৳80 was deducted for 2 kg tomatoes. Do you want to file a dispute about this deduction?',
      disputeCta: 'Yes, File Dispute',
      disputeDoneCta: 'Dispute Submitted ✓',
      humanCta: 'Talk to a Human',
      disputeDone: 'Dispute logged. Support officer will call you within 15 minutes.',
      faqTitle: 'Common Questions',
    },
  },
};
