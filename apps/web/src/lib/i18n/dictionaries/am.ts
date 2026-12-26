import type { Dictionary } from "./en";

export const am: Dictionary = {
  nav: {
    dashboard: "ዳሽቦርድ",
    leadIntake: "የሊዶች/ተስፋዎች መዝገብ",
    stackingMatrix: "የክፍሎች ማትሪክስ",
    contractsPdf: "ውሎችና ፒዲኤፍ",
    buyerPortal: "የገዥዎች ፖርታል",
    reports: "ሪፖርቶች",
    pipeline: "ፓይፕላይን (ሂደት)",
    activities: "እንቅስቃሴዎች (መዝገብ)",
    transactions: "ክፍያዎች እና ፋይናንስ",
    leads: "ሊዶች / ተስፋዎች",
    customers: "ደበኞች",
    deals: "የሽያጭ ስምምነቶች",
    tasks: "ተግባራት",
    meetings: "ስብሰባዎች",
    calls: "ስልክ ጥሪዎች",
    siteVisits: "የቦታ ጉብኝቶች",
    projects: "ፕሮጀክቶች",
    units: "የህንፃ ክፍሎች",
    reservations: "የቅድመ ይዞታዎች",
    contracts: "ውሎች",
    paymentSchedules: "የክፍያ መርሃ ግብሮች",
    campaigns: "ካምፔኖች (ማርኬቲንግ)",
    sms: "ኤስኤምኤስ እና አውቶሜሽን",
    documents: "ሰነዶች",
    settings: "ማስተካከያዎች",
    modules: "ክፍሎች / ሞጁሎች",
    salesReports: "የሽያጭ ሪፖርቶች", // TODO: review-am
    toggleNavigation: "ዝርዝሩን ክፈት/ዝጋ", // TODO: review-am
  },
  statuses: {
    AVAILABLE: "ክፍት", // TODO: review-am
    ACTIVE: "ንቁ", // TODO: review-am
    VERIFIED: "የተረጋገጠ", // TODO: review-am
    SIGNED: "የተፈረመ", // TODO: review-am
    COMPLETED: "የተጠናቀቀ", // TODO: review-am
    APPROVED: "የጸደቀ", // TODO: review-am
    PAID: "የተከፈለ", // TODO: review-am
    WON: "የተሳካ", // TODO: review-am
    RESERVED: "የተያዘ", // TODO: review-am
    PENDING: "በመጠባበቅ ላይ", // TODO: review-am
    PENDING_REVIEW: "ግምገማ በመጠባበቅ ላይ", // TODO: review-am
    PENDING_SIGNATURE: "ፊርማ በመጠባበቅ ላይ", // TODO: review-am
    SCHEDULED: "ተቀጥሯል", // TODO: review-am
    QUALIFIED: "ብቁ", // TODO: review-am
    PROPOSAL: "ሃሳብ ቀርቧል", // TODO: review-am
    WARM_LEADS: "ቅርብ ሊዶች", // TODO: review-am
    SOLD: "የተሸጠ", // TODO: review-am
    CONVERTED_TO_CONTRACT: "ወደ ውል ተቀይሯል", // TODO: review-am
    TITLE_DEED: "ካርታና ደብተር", // TODO: review-am
    HANDOVER_KEYS: "ቁልፍ ርክክብ", // TODO: review-am
    CANCELLED: "የተሰረዘ", // TODO: review-am
    EXPIRED: "ጊዜው ያለፈበት", // TODO: review-am
    REJECTED: "ተቀባይነት ያላገኘ", // TODO: review-am
    LOST: "ያልተሳካ", // TODO: review-am
    OVERDUE: "ጊዜው ያለፈበት ክፍያ", // TODO: review-am
    FAILED: "አልተሳካም", // TODO: review-am
    NEW: "አዲስ", // TODO: review-am
    COLD_LEADS: "ቀዝቃዛ ሊዶች", // TODO: review-am
    SITE_VISITORS: "የቦታ ጎብኚዎች", // TODO: review-am
    OTHER: "ሌላ", // TODO: review-am
    UNKNOWN: "ያልታወቀ", // TODO: review-am
  },
  navSections: {
    salesPipeline: "የሽያጭና የሂደት መስመር",
    activities: "እንቅስቃሴዎች እና ቀጠሮዎች",
    inventory: "የህንፃ ክፍሎች ዝርዝር",
    finance: "ክፍያዎች እና ፋይናንስ",
    marketing: "ማርኬቲንግ እና አውቶሜሽን",
    system: "ሲስተም እና ሰነዶች",
  },
  actions: {
    demoCredentials: "የሙከራ መለያ መረጃ",
    copiedCredentials: "የሙከራ መለያ መረጃ ተቀድቷል!",
    launchCommandCenter: "የ14 ቀን ነፃ ሙከራ ጀምር",
    exploreDemoAccount: "የሙከራ መለያውን ይመልከቱ",
    quickCreate: "ፈጣን መፍጠሪያ",
    createRecord: "መዝገብ ፍጠር",
    searchPlaceholder: "መዝገቦችን ወይም ሞጁሎችን ይፈልጉ…",
    searchModules: "ሞጁሎችን ይፈልጉ…",
    signOut: "ውጣ",
    accountSettings: "የመለያ ማስተካከያዎች",
    refreshData: "አድስ",
    moreActions: "ተጨማሪ እርምጃዎች", // TODO: review-am
    copied: "ተቀድቷል!",
    create: "አዲስ ፍጠር",
    edit: "አስተካክል",
    delete: "ሰርዝ",
    save: "ስራውን አስቀምጥ",
    cancel: "ሰርዝ/ተመለስ",
    filter: "አጣራ",
    search: "ፈልግ",
    export: "መረጃ ላክ (Export)",
    import: "መረጃ አስገባ (Import)",
    submit: "አስገባ",
    confirm: "አረጋግጥ",
    back: "ወደ ኋላ",
    next: "ቀጣይ",
    viewDetails: "ዝርዝር ይመልከቱ",
    downloadPdf: "ፒዲኤፍ አውርድ",
    print: "አትም (Print)",
    status: "ሁኔታ",
    reset: "እንደገና አስጀምር", // TODO: review-am
  },
  hero: {
    badge: "የኢንተርፕራይዝ የሪል እስቴት ሽያጭ እና ህንፃ ማኔጅመንት ሲስተም",
    titleStart: "የሪል እስቴት ሽያጭዎን 3 እጥፍ በፍጥነት ያጠናቅቁ በ",
    titleBrand: "ቤትፍሎው CRM",
    subtitle: "ለሪል እስቴት አልሚዎች ሁሉንም በአንድ የያዘ የተቀናጀ የሽያጭ ማኔጅመንት። የገዢዎች መዝገብ፣ የወለል ክፍሎች መያዣ፣ የባንክ ክፍያ መርሃ ግብር እና የሕጋዊ ውል ፊርማዎችን በቴክኖሎጂ ያቃልሉ።",
    selectWorkflows: "ለመሞከር ዋና የሽያጭ ሂደቶችን ይምረጡ:",
    demoLogin: "የሙከራ መግቢያ:",
    workflows: {
      leads: "የገዢዎች መዝገብ (Leads)",
      units: "የክፍሎች ወለል ማትሪክስ",
      pipeline: "የሽያጭ ካንባን ሂደት",
      visits: "የቦታ ጉብኝት ቀጠሮ",
      payments: "የክፍያ ደረጃዎች",
      contracts: "ፒዲኤፍ እና ዲጂታል ፊርማ",
    },
  },
  dashboard: {
    greetingMorning: "እንደምን አደሩ",
    greetingAfternoon: "እንደምን ዋሉ",
    greetingEvening: "እንደምን አመሹ",
    subtitle: "ዛሬ በሪል እስቴት ሽያጭዎ ላይ የተመዘገቡ አዳዲስ መረጃዎች።",
    commandCenter: "የሽያጭ ሥራዎች", // TODO: review-am
    overviewForRole: "አጠቃላይ መረጃ ለ", // TODO: review-am
    home: "ዋና ገጽ",
    todaysWork: "የዛሬ ሥራ", // TODO: review-am
    pending: "በመጠባበቅ ላይ", // TODO: review-am
    scheduled: "የተያዘ", // TODO: review-am
    loadFailed: "ዳሽቦርዱን መጫን አልተቻለም።", // TODO: review-am
    openTasksHint: "ከወኪል ክትትል የሚፈልግ", // TODO: review-am
    scheduledMeetingsHint: "የቦታ ጉብኝቶችና ከገዥዎች ጋር ስብሰባዎች", // TODO: review-am
    pipelineByStage: "የሽያጭ ሂደት በደረጃ", // TODO: review-am
    pipelineByStageHint: "ንቁ ስምምነቶች በሚገኙበት ደረጃ ተከፋፍለው።", // TODO: review-am
    snapshotTitle: "የዛሬ አጠቃላይ እይታ",
    snapshotSubtitle: "የሽያጭ ሂደቱ አሁን ያለበት ሁኔታ።", // TODO: review-am
    viewSalesReport: "የሽያጭ ሪፖርት ይመልከቱ",
    pipelineValue: "የሽያጭ ሂደት ዋጋ",
    activeOpportunities: "ክፍት ዕድሎች",
    activeDeals: "ክፍት ስምምነቶች",
    opportunityInProgress: "ዕድል በሂደት ላይ",
    opportunitiesInProgress: "ዕድሎች በሂደት ላይ",
    openFollowUps: "ክፍት ክትትሎች",
    taskNeedsAttention: "ተግባር ትኩረት ይፈልጋል",
    tasksNeedAttention: "ተግባራት ትኩረት ይፈልጋሉ",
    todaysVisits: "የዛሬ ጉብኝቶች",
    buyerMeetingsScheduled: "የገዢዎች ቀጠሮዎች በቀን መቁጠሪያው ላይ",
    calendarClear: "የቀን መቁጠሪያዎ ባዶ ነው",
    totalPipelineLabel: "ጠቅላላ የሽያጭ ሂደት",
    totalLeads: "ጠቅላላ የገዢዎች መዝገብ",
    totalPipeline: "ጠቅላላ የሽያጭ መጠን",
    totalUnits: "ጠቅላላ የህንፃ ክፍሎች",
    availableUnits: "ያልተያዙ ክፍሎች",
    heldUnits: "በጊዜያዊ መያዣ ላይ ያሉ",
    soldUnits: "የተሸጡ ክፍሎች",
    recentActivity: "ያለፉ የቅርብ እንቅስቃሴዎች",
    topPerformers: "ከፍተኛ ሽያጭ ያደረጉ ኪራዮች/ወኪሎች",
    salesForecast: "የወደፊት የሽያጭ ግምት",
    openTasks: "ያልተጠናቀቁ ተግባራት", // TODO: review-am
    scheduledMeetings: "የተቀጠሩ ስብሰባዎች እና የቦታ ጉብኝቶች", // TODO: review-am
    todaysLeads: "የዛሬ ገዢዎች/ሊዶች", // TODO: review-am
    topDeals: "ከፍተኛ የሽያጭ ስምምነቶች", // TODO: review-am
    activityLog: "የሲስተም እንቅስቃሴ መዝገብ", // TODO: review-am
    viewAll: "ሁሉንም ይመልከቱ", // TODO: review-am
    taskTitle: "የተግባር ርዕስ", // TODO: review-am
    dueDate: "መጠናቀቂያ ቀን", // TODO: review-am
    status: "ሁኔታ", // TODO: review-am
    assignee: "ኃላፊ", // TODO: review-am
    meetingVisit: "ስብሰባ / ጉብኝት", // TODO: review-am
    date: "ቀን", // TODO: review-am
    client: "ደንበኛ", // TODO: review-am
    leadName: "የገዢ ስም", // TODO: review-am
    company: "ድርጅት", // TODO: review-am
    source: "ምንጭ", // TODO: review-am
    dealName: "የስምምነት ስም", // TODO: review-am
    value: "ዋጋ", // TODO: review-am
    stage: "ደረጃ", // TODO: review-am
    customer: "ደንበኛ", // TODO: review-am
    noTasks: "ምንም ያልተጠናቀቁ ተግባራት አልተገኙም።", // TODO: review-am
    noVisits: "ምንም የተቀጠሩ የቦታ ጉብኝቶች የሉም።", // TODO: review-am
    noLeads: "ዛሬ ምንም አዲስ ገዢ አልተመዘገበም።", // TODO: review-am
    noDeals: "ምንም ክፍት የሽያጭ ስምምነቶች አልተገኙም።", // TODO: review-am
    unassigned: "ያልተመደበ", // TODO: review-am
  },
  // TODO: review-am
  auth: {
    signIn: "ይግቡ", // TODO: review-am
    register: "ተመዝገብ", // TODO: review-am
    forgotPassword: "የይለፍ ቃል ረስተዋል?", // TODO: review-am
    resetPassword: "የይለፍ ቃል ቀይር", // TODO: review-am
    email: "ኢሜይል", // TODO: review-am
    password: "የይለፍ ቃል", // TODO: review-am
    firstName: "ስም", // TODO: review-am
    lastName: "የአባት ስም", // TODO: review-am
    inviteCode: "የግብዣ ኮድ (ከተፈለገ)", // TODO: review-am
    resetToken: "የማስተካከያ ኮድ", // TODO: review-am
    newPassword: "አዲስ የይለፍ ቃል", // TODO: review-am
    rememberMe: "አስታውሰኝ", // TODO: review-am
    signInBtn: "ይግቡ", // TODO: review-am
    registerBtn: "የድርጅት መለያ ፍጠር", // TODO: review-am
    forgotBtn: "የማስተካከያ መመሪያ ላክ", // TODO: review-am
    resetBtn: "የይለፍ ቃል ቀይር", // TODO: review-am
    backToSignIn: "ወደ መግቢያ ገጽ ተመለስ", // TODO: review-am
    forgotPasswordLink: "የይለፍ ቃል ረስተዋል?", // TODO: review-am
    systemSubtitle: "የሪል እስቴት ሽያጭ እና የውል ሲስተም", // TODO: review-am
    heroLine: "ለኢትዮጵያ አልሚዎች የሽያጭ፣ የንብረት እና የውል ሥርዓት።", // TODO: review-am
    portalAccess: "ይግቡ",
    portalAccessHint: "የBetFlow የሥራ መለያዎን ይጠቀሙ።", // TODO: review-am
    internalUseOnly: "ለውስጥ አገልግሎት ብቻ", // TODO: review-am
    inviteCodeHint:
      "ትክክለኛ የግብዣ ኮድ ከሌለ፣ መለያዎ ከመግባትዎ በፊት በአስተዳዳሪ መጽደቅ አለበት።", // TODO: review-am
    resetPrompt: "ወደ ኢሜይልዎ የተላከውን ኮድ ከአዲሱ የይለፍ ቃል ጋር ያስገቡ።", // TODO: review-am
    noAccount: "መለያ የለዎትም?", // TODO: review-am
    registerHere: "እዚህ ይመዝገቡ", // TODO: review-am
    haveAccount: "መለያ አለዎት?", // TODO: review-am
    developedBy: "በገበታ ትሬዲንግ ቴክኖሎጂ የተሠራ", // TODO: review-am
    signingIn: "በመግባት ላይ…", // TODO: review-am
    signedInRedirecting: "ገብተዋል። በማዞር ላይ…", // TODO: review-am
    registering: "መለያ በመፍጠር ላይ…", // TODO: review-am
    // Previously read "ተ ενεργታቷል" — a machine translation had spliced Greek
    // characters into the middle of the Amharic word.
    accountActivated: "መለያው ነቅቷል። ወደ ዳሽቦርድ በማዞር ላይ…", // TODO: review-am
    pendingApproval: "ምዝገባው ተሳክቷል። ከመግባትዎ በፊት በአስተዳዳሪው መጽደቅ አለበት።", // TODO: review-am
    registeredSignIn: "መለያው ተመዝግቧል። እባክዎ ይግቡ።", // TODO: review-am
    resetInstructionsSent: "መመሪያ ተልኳል። እባክዎን ኢሜይልዎን ይመልከቱ።", // TODO: review-am
    resetSuccess: "የይለፍ ቃል ተቀይሯል። አሁን በአዲሱ የይለፍ ቃል መግባት ይችላሉ።", // TODO: review-am
    forceChangePassword: "አዲስ የይለፍ ቃል ያስገቡ", // TODO: review-am
    changePasswordPrompt: "ለደህንነት ሲባል፣ ወደ ሲስተሙ ከመግባትዎ በፊት የመጀመሪያውን የይለፍ ቃል በአዲስ መተካት አለብዎት።", // TODO: review-am
    currentPassword: "የአሁኑ የይለፍ ቃል", // TODO: review-am
    confirmPassword: "አዲሱን የይለፍ ቃል ያረጋግጡ", // TODO: review-am
    changePasswordBtn: "አስቀምጠው ይቀጥሉ", // TODO: review-am
    mustChangeNotice:
      "የመጀመሪያ መግቢያ ነው። ወደ ሥራ ቦታው ከመግባትዎ በፊት አዲስ የይለፍ ቃል ያስገቡ።", // TODO: review-am
    passwordUpdated: "የይለፍ ቃሉ ተቀይሯል። ወደ ሥራ ቦታው በማዞር ላይ…", // TODO: review-am
    resetCodeGenerated: "የማስተካከያ ኮድ ተዘጋጅቷል። ከታች ያስገቡት።", // TODO: review-am
    errSignIn: "በእነዚህ መረጃዎች መግባት አልተቻለም።", // TODO: review-am
    errGeneric: "ችግር ተፈጥሯል።", // TODO: review-am
    errPasswordMismatch: "አዲሱ የይለፍ ቃል እና ማረጋገጫው አይዛመዱም።", // TODO: review-am
    errSessionExpired: "ጊዜው አልፎበታል። እባክዎ እንደገና ይግቡ።", // TODO: review-am
    errPasswordCriteria: "የይለፍ ቃሉን መቀየር አልተቻለም። መስፈርቶቹን ያረጋግጡ።", // TODO: review-am
    errPasswordUpdate: "የይለፍ ቃል መቀየር አልተሳካም።", // TODO: review-am
    errRegister: "መለያ መመዝገብ አልተቻለም።", // TODO: review-am
    errRegisterFailed: "ምዝገባው አልተሳካም።", // TODO: review-am
    errForgot: "የይለፍ ቃል ማስተካከያ ጥያቄውን ማስኬድ አልተቻለም።", // TODO: review-am
    errRequestFailed: "ጥያቄው አልተሳካም።", // TODO: review-am
    errReset: "የይለፍ ቃሉን መቀየር አልተቻለም። የማስተካከያ ኮዱን ያረጋግጡ።", // TODO: review-am
  },
  // TODO: review-am
  pipeline: {
    title: "የሽያጭ ሂደት (Pipeline)",
    subtitle: "የገዢዎችን፣ የደንበኞችን እና የሽያጭ ስምምነቶችን ሂደት ይከታተሉ።", // TODO: review-am
    tabLeads: "የሊዶች መዝገብ", // TODO: review-am
    tabCustomers: "ደንበኞች እና ግንኙነቶች", // TODO: review-am
    tabDeals: "የሽያጭ ስምምነቶች", // TODO: review-am
    moveToStage: "ወደ ደረጃ አዛውር",
    moving: "በማዛወር ላይ…",
    stale: "ያልተንቀሳቀሰ",
    staleHint:
      "ይህ ስምምነት ለሁለት ሳምንታት ወይም ከዚያ በላይ ደረጃ አልቀየረም — ክትትል ያስፈልገዋል።",
    daysInStageHint: "በአሁኑ ደረጃ የቆየባቸው ቀናት",
  },
  // TODO: review-am
  transactions: {
    title: "ክፍያዎች እና ፋይናንስ",
    subtitle: "የክፍሎች መያዣዎችን፣ ህጋዊ ውሎችን እና የባንክ ክፍያ ደረጃዎችን ይከታተሉ።", // TODO: review-am
    tabReservations: "የክፍሎች መያዣዎች", // TODO: review-am
    tabContracts: "የሽያጭ ውሎች", // TODO: review-am
    tabPayments: "የክፍያ መርሃ ግብሮች እና ደረሰኞች", // TODO: review-am
  },
  // TODO: review-am
  projects: {
    title: "የህንፃ ፕሮጀክቶች እና ልማቶች",
    subtitle: "የህንፃ ወለሎችን፣ የኮንስትራክሽን ደረጃዎችን እና የክፍሎችን ስርጭት ይከታተሉ።", // TODO: review-am
    newProject: "አዲስ ፕሮጀክት", // TODO: review-am
    searchProjects: "ፕሮጀክቶችን ይፈልጉ...", // TODO: review-am
    allCategories: "ሁሉም ምድቦች", // TODO: review-am
    buildings: "ህንፃዎች", // TODO: review-am
    units: "ክፍሎች", // TODO: review-am
    progress: "የግንባታ ሂደት", // TODO: review-am
    statusPlanning: "በእቅድ ላይ", // TODO: review-am
    statusActive: "በግንባታ ላይ", // TODO: review-am
    statusSelling: "በሽያጭ ላይ", // TODO: review-am
    statusCompleted: "የተጠናቀቀ", // TODO: review-am
    statusOnHold: "በጊዜያዊ እገዳ ላይ", // TODO: review-am
  },
  // TODO: review-am
  reports: {
    title: "የሪፖርቶች እና አናሊቲክስ ማውጫ",
    subtitle: "የሽያጭ ሪፖርቶችን፣ የክፍሎች ይዞታዎችን እና የፋይናንስ ግምቶችን ይመልከቱ።", // TODO: review-am
    searchReports: "ሪፖርቶችን ይፈልጉ...", // TODO: review-am
    allReports: "ሁሉም ሪፖርቶች", // TODO: review-am
    favorites: "የተመረጡ", // TODO: review-am
    exportCsv: "CSV መረጃ ላክ", // TODO: review-am
    printCatalog: "ማውጫውን አትም", // TODO: review-am
  },
  // TODO: review-am
  settings: {
    title: "የሲስተም ማስተካከያዎች",
    subtitle: "የግል መለያ ደህንነት እና የድርጅት መቆጣጠሪያዎች።", // TODO: review-am
    profile: "የግል መረጃ", // TODO: review-am
    workspace: "የድርጅት ማስተካከያ", // TODO: review-am
    roles: "ሚናዎች እና ፈቃዶች", // TODO: review-am
    users: "የቡድን አባላት", // TODO: review-am
  },
  // TODO: review-am
  activities: {
    title: "የእንቅስቃሴዎች መዝገብ",
    subtitle: "የተግባራት፣ የስብሰባዎች፣ የስልክ ጥሪዎች እና የቦታ ጉብኝቶች የተቀናጀ መዝገብ።", // TODO: review-am
    tabTasks: "ተግባራት እና ስራዎች", // TODO: review-am
    tabMeetings: "ስብሰባዎች እና ምክክሮች", // TODO: review-am
    tabCalls: "የስልክ ጥሪዎች መዝገብ", // TODO: review-am
    tabSiteVisits: "የቦታ ጉብኝቶች", // TODO: review-am
  },
  // TODO: review-am
  campaigns: {
    title: "ካምፔኖች እና ማርኬቲንግ አውቶሜሽን",
    subtitle: "የቴሌግራም መልእክቶች፣ የፌስቡክ/ኢንስታግራም ገዢዎች እና የኤስኤምኤስ አውቶሜሽኖችን ይቆጣጠሩ።", // TODO: review-am
    tabSocial: "ማህበራዊ ሚዲያ እና ካምፔኖች", // TODO: review-am
    tabSms: "ኤስኤምኤስ እና አውቶሜሽን", // TODO: review-am
    accessRestricted: "መዳረሻ ተከልክሏል", // TODO: review-am
  },
  // TODO: review-am
  documents: {
    title: "የሰነዶች መዝገብ እና KYC ማረጋገጫ",
    subtitle: "የገዢዎች መታወቂያ፣ የባለቤትነት ካርታ፣ የቲን ሰነዶች እና ህጋዊ ማስረጃዎች መዝገብ።", // TODO: review-am
  },
  // TODO: review-am
  portal: {
    title: "የገዢዎች ፖርታል",
    subtitle: "የተያዙ ክፍሎችን፣ የክፍያ ደረጃዎችን፣ የተፈረሙ ውሎችን ይመልከቱ እና የባንክ ገቢ ደረሰኞችን ይስቀሉ።", // TODO: review-am
  },
  leads: {
    title: "የገዢዎች መዝገብ እና የሽያጭ ሂደት",
    subtitle: "ከማህበራዊ ሚዲያ፣ ከዌብሳይት እና በአካል የመጡ ገዢዎችን ይከታተሉ እና ወደ ደበኝነት ይለውጡ።",
    newLead: "አዲስ ገዢ አስገባ",
    leadName: "የገዢ ስም",
    company: "ድርጅት",
    email: "ኢሜይል",
    phone: "ስልክ ቁጥር",
    source: "የመጣበት ምንጭ",
    owner: "ኃላፊው ወኪል",
    aiScore: "የኤአይ (AI) የፍላጎት ደረጃ",
    status: "ሁኔታ",
    createdAt: "የተመዘገበበት ቀን",
    statusNew: "አዲስ",
    statusContacted: "ግንኙነት ተደርጓል",
    statusQualified: "ብቁ ገዢ",
    statusFollowUp: "ክትትል የሚደረግበት",
    statusWon: "የተሳካ (ተገዝቷል)",
    statusLost: "ያልተሳካ",
    convertToCustomer: "ወደ ደበኝነት ለውጥ",
    allLeads: "ሁሉም ሊዶች", // TODO: review-am
    diasporaLeads: "የዲያስፖራ ሊዶች", // TODO: review-am
    localLeads: "የሀገር ውስጥ ሊዶች", // TODO: review-am
    searchLeads: "ሊዶችን ይፈልጉ...", // TODO: review-am
  },
  units: {
    title: "የህንፃ ክፍሎች እይታ",
    subtitle: "እያንዳንዱ ክፍል በወለል ቅደም ተከተል፣ ከነባራዊ ሁኔታው ጋር።", // TODO: review-am
    building: "ህንፃ",
    floor: "ወለል",
    floorsLabel: "ወለሎች", // TODO: review-am
    unitNumber: "የክፍል ቁጥር",
    type: "የክፍል ዓይነት",
    price: "ዋጋ",
    area: "ስፋት (በካሬ ሜትር)",
    statusAvailable: "ያልተያዘ (ክፍት)",
    statusHeld: "በጊዜያዊ መያዣ ላይ",
    statusSold: "የተሸጠ",
    statusReserved: "በቅድመ ይዞታ ላይ",
    plan: "የክፍያ ዕቅድ",
    planFailed: "ለዚህ ክፍል የክፍያ ዕቅድ ማስላት አልተቻለም።",
    openPanel: "ክፈት",
    holdLoadFailed: "የዚህን ክፍል መያዣ መጫን አልተቻለም።",
    holdForbidden: "መያዣዎችን የማስተዳደር ፈቃድ የለዎትም።",
    holdUnit: "ጊዜያዊ መያዣ አድርግ",
    reserveUnit: "በቅድመ ይዞታ ያዝ",
    searchUnits: "ክፍሎችን ይፈልጉ…", // TODO: review-am
    noStackingData: "በዚህ ምርጫ የሚዛመድ የህንፃ ክፍል የለም።", // TODO: review-am
    noUnitsOnFloor: "በዚህ ወለል የሚዛመድ ክፍል የለም።", // TODO: review-am
    viewPlan: "የወለል እይታ", // TODO: review-am
    viewTable: "ሠንጠረዥ", // TODO: review-am
    availabilityTitle: "የክፍሎች ክፍትነት", // TODO: review-am
    availabilityHint: "ከቅድመ ይዞታ፣ ከውሎች እና ከግንባታ ደረጃ ጋር የተጣጣመ።", // TODO: review-am
    noUnitsTitle: "ክፍል አልተገኘም", // TODO: review-am
    noUnitsDescription: "በዚህ ፕሮጀክት ዝርዝር ውስጥ ገና ክፍሎች የሉም።", // TODO: review-am
    projectStage: "ፕሮጀክትና ደረጃ", // TODO: review-am
    override: "ቀይር", // TODO: review-am
    loadFailed: "ዝርዝሩን መጫን አልተቻለም።", // TODO: review-am
    downPayment: "ቅድመ ክፍያ", // TODO: review-am
    handoverAmount: "በርክክብ ጊዜ", // TODO: review-am
    installmentAmount: "በየክፍያው", // TODO: review-am
  },
  contracts: {
    title: "የሽያጭ ውሎች እና ዲጂታል ፊርማ",
    subtitle: "የህንፃ ሽያጭ ውሎችን ያዘጋጁ፣ የፀደቁበትን ደረጃ ይከታተሉ እና ዲጂታል ፊርማ ይውሰዱ።",
    newContract: "አዲስ የሽያጭ ውል",
    contractNumber: "የውል ቁጥር",
    buyerName: "የገዢው ስም",
    purchasePrice: "የግዢ ዋጋ",
    depositAmount: "የቅድመ ክፍያ መጠን",
    paymentPlan: "የክፍያ መርሃ ግብር",
    statusDraft: "ረቂቅ",
    statusPending: "ፊርማ የሚጠበቅበት",
    statusSigned: "የተፈረመ እና የፀደቀ",
    statusCompleted: "የተጠናቀቀ",
    signContract: "ውሉን በዲጂታል ፈርም",
    downloadAgreement: "የፒዲኤፍ ውል አውርድ",
    searchContracts: "ውሎችን ይፈልጉ...", // TODO: review-am
  },
  deals: {
    title: "የሽያጭ ካንባን ሂደት",
    subtitle: "የሽያጭ ሂደቶችን ከመጀመሪያው ጥያቄ እስከ ካርታና ደብተር ዝውውር ድረስ ይከታተሉ።",
    stageDiscovery: "የመጀመሪያ ጥያቄ",
    stageSiteVisit: "የቦታ ጉብኝት ተቀጥሯል",
    stageNegotiation: "ድርድር እና ስምምነት",
    stageContract: "ውል በመጠባበቅ ላይ",
    stageClosedWon: "በተሳካ ሁኔታ የተሸጠ",
    stageClosedLost: "ያልተሳካ ሽያጭ",
    dealValue: "የስምምነቱ ዋጋ",
    probability: "የመሸጥ እድል (%)",
    newDeal: "አዲስ የሽያጭ ስምምነት", // TODO: review-am
    searchDeals: "ስምምነቶችን ይፈልጉ…", // TODO: review-am
    winProbability: "የመሸጥ እድል",
    winProbShort: "እድል %", // TODO: review-am
    forecast: "ትንበያ", // TODO: review-am
    dropHere: "ስምምነቶችን እዚህ ይጣሉ", // TODO: review-am
    editDeal: "ስምምነቱን አስተካክል", // TODO: review-am
    deleteDeal: "ስምምነቱን ሰርዝ", // TODO: review-am
    dealName: "ስምምነት", // TODO: review-am
    customer: "ደንበኛ",
    unit: "ክፍል", // TODO: review-am
    value: "ዋጋ",
    stage: "ደረጃ", // TODO: review-am
    weightedValue: "የተመዘነ ዋጋ", // TODO: review-am
    actions: "እርምጃዎች", // TODO: review-am
    forecastTable: "የትንበያ ዝርዝር", // TODO: review-am
    forecastTableHint: "እያንዳንዱ ንቁ ስምምነት ከተመዘነ ዋጋው ጋር።", // TODO: review-am
    noneFound: "ንቁ ስምምነት የለም።", // TODO: review-am
  },
  payments: {
    title: "የባንክ ክፍያ መርሃ ግብሮች እና ደረጃዎች",
    subtitle: "የገዢዎችን ክፍያዎች፣ የባንክ ገቢ ደረሰኞችን እና ያልተከፈሉ ቀሪዎችን ይከታተሉ።",
    milestone: "የክፍያ ደረጃ",
    percentage: "መቶኛ (%)",
    amount: "የገንዘብ መጠን",
    paidAmount: "የተከፈለ መጠን",
    remainingAmount: "ቀሪ ሂሳብ",
    dueDate: "መከፈል ያለበት ቀን",
    statusPaid: "ሙሉ በሙሉ የተከፈለ",
    statusPartial: "በከፊል የተከፈለ",
    statusPending: "ያልተከፈለ",
    statusOverdue: "ቀኑ ያለፈበት",
    newPayment: "ክፍያ መዝግብ", // TODO: review-am
    searchPayments: "ክፍያዎችን ይፈልጉ...", // TODO: review-am
  },
  customers: {
    title: "የገዢ ደንበኞች እና እውቂያዎች",
    subtitle: "የተደራጀ የደንበኞች ማውጫ፣ የKYC ማረጋገጫ ሁኔታ እና የገዟቸው ቤቶች ዝርዝር።",
    newCustomer: "አዲስ ደንበኛ",
    searchCustomers: "ደንበኞችን ይፈልጉ...",
    allCustomers: "ሁሉም ደንበኞች",
    diasporaCustomers: "የዲያስፖራ ገዢዎች",
    localCustomers: "የሀገር ውስጥ ገዢዎች",
    filterTitle: "ማጣሪያዎች",
    customerName: "የደንበኛ ስም",
    email: "ኢሜይል አድራሻ",
    phone: "ስልክ ቁጥር",
    kycStatus: "የKYC ሁኔታ",
    kycVerified: "KYC የተረጋገጠ",
    kycPending: "KYC በመጠባበቅ ላይ",
    kycRejected: "KYC ውድቅ የተደረገ",
    unitsOwned: "የተያዙ ክፍሎች ብዛት",
    totalPurchases: "ጠቅላላ የክፍሎች ዋጋ",
    createdDate: "የተመዘገበበት ቀን",
    editCustomer: "ደንበኛ አስተካክል",
    deleteCustomer: "ደንበኛ ሰርዝ",
    noCustomersFound: "ምንም የደንበኛ መረጃ አልተገኘም።",
  },
  siteVisits: {
    title: "የቦታ ጉብኝቶች እና የሳይት ጉብኝት ቀጠሮዎች",
    subtitle: "የግንባታ ቦታ ጉብኝቶችን ያቅዱ፣ የትራንስፖርት መኪናዎችን ይመድቡ እና የደንበኞችን አስተያየት ይመዝግቡ።",
    newVisit: "የሳይት ጉብኝት ቀጥሩ",
    searchVisits: "ጉብኝቶችን ይፈልጉ...",
    allVisits: "ሁሉም ጉብኝቶች",
    upcomingVisits: "የሚመጡ ጉብኝቶች",
    completedVisits: "የተጠናቀቁ ጉብኝቶች",
    client: "ደንበኛ / ሊድ",
    project: "የፕሮጀክት ቦታ",
    scheduledTime: "የጉብኝት ቀን እና ሰዓት",
    driverVehicle: "ትራንስፖርት / ሹፌር",
    assignedAgent: "አስጎብኚ የሽያጭ ባለሙያ",
    statusScheduled: "የተቀጠረ",
    statusCompleted: "የተጠናቀቀ",
    statusCancelled: "የተሰረዘ",
    statusNoShow: "ያልተገኘ (No-Show)",
    pickupLocation: "የመነሻ / የመጫኛ ቦታ",
    notes: "የጉብኝት ማስታወሻ እና አስተያየት",
    noVisitsFound: "ምንም የተቀጠሩ የሳይት ጉብኝቶች የሉም።",
  },
  tasks: {
    title: "ተግባራት እና የክትትል ስራዎች",
    subtitle: "የሽያጭ ባለሙያዎችን ክትትል፣ የውል ማረጋገጫዎችን እና የቀን ገደቦችን ያስተዳድሩ።",
    newTask: "አዲስ ተግባር ፍጠር",
    searchTasks: "ተግባራትን ይፈልጉ...",
    allTasks: "ሁሉም ተግባራት",
    pendingTasks: "በሂደት ላይ ያሉ ተግባራት",
    completedTasks: "የተጠናቀቁ ተግባራት",
    taskTitle: "የተግባር ዝርዝር / መግለጫ",
    priority: "ቅድሚያ",
    priorityHigh: "ከፍተኛ ቅድሚያ",
    priorityMedium: "መካከለኛ ቅድሚያ",
    priorityLow: "ዝቅተኛ ቅድሚያ",
    dueDate: "መጠናቀቂያ ቀን",
    assignee: "የተመደበለት ባለሙያ",
    statusOpen: "ክፍት",
    statusInProgress: "በሂደት ላይ",
    statusCompleted: "የተጠናቀቀ",
    noTasksFound: "ምንም የተግባር መረጃ አልተገኘም።",
  },
  reservations: {
    title: "የክፍል ቅድመ ይዞታዎች እና መያዣዎች",
    subtitle: "የቅድመ ይዞታ ክፍያዎችን፣ የቀን ቆጣሪዎችን እና የክፍል መቆለፊያ ሁኔታዎችን ይከታተሉ።",
    newReservation: "ክፍል በጊዜያዊነት ያዝ",
    searchReservations: "መያዣዎችን ይፈልጉ...",
    allReservations: "ሁሉም መያዣዎች",
    activeReservations: "ንቁ መያዣዎች",
    expiredReservations: "ጊዜያቸው ያለፈባቸው",
    unitNumber: "የክፍል ቁጥር",
    buyerName: "የገዢ ስም",
    depositPaid: "የተከፈለ የማስያዣ ገንዘብ",
    expiryDate: "የመያዣው ማብቂያ ቀን",
    statusActive: "ንቁ መያዣ",
    statusExpired: "ጊዜው ያለፈበት",
    statusCancelled: "የተሰረዘ",
    statusConverted: "ወደ ሙሉ ሽያጭ የተለወጠ",
    cancelReservation: "መያዣውን ልቀቅ",
    convertDeal: "ወደ ሽያጭ ውል ቀይር",
    noReservationsFound: "ምንም ንቁ የክፍል መያዣዎች አልተገኙም።",
  },
  calls: {
    title: "የስልክ ጥሪዎች መዝገብ",
    subtitle: "የገዢዎችን የስልክ ጥያቄዎች፣ የሽያጭ ክትትል ጥሪዎችን እና የውይይት ማጠቃለያዎችን ይከታተሉ።",
    newCall: "ስልክ ጥሪ መዝግብ",
    searchCalls: "ጥሪዎችን ይፈልጉ...",
    allCalls: "ሁሉም ጥሪዎች",
    clientName: "ደንበኛ / ገዢ",
    callType: "የጥሪ ዓይነት",
    inbound: "ገቢ ጥሪ",
    outbound: "ወጪ ጥሪ",
    duration: "የፈጀው ጊዜ (ደቂቃ)",
    outcome: "የጥሪ ውጤት",
    scheduledAt: "ቀን እና ሰዓት",
    callNotes: "የጥሪው ማጠቃለያ",
    noCallsFound: "ምንም የተመዘገቡ የስልክ ጥሪዎች የሉም።",
  },
  meetings: {
    title: "ስብሰባዎች እና የምክክር ቀጠሮዎች",
    subtitle: "የቢሮ ውስጥ የሽያጭ ምክክሮችን፣ የፕሮጀክት ማብራሪያዎችን እና የስምምነት ውይይቶችን ያስተዳድሩ።",
    newMeeting: "ስብሰባ ቀጥሩ",
    searchMeetings: "ስብሰባዎችን ይፈልጉ...",
    allMeetings: "ሁሉም ስብሰባዎች",
    upcomingMeetings: "የሚመጡ ስብሰባዎች",
    meetingTitle: "የስብሰባው ርዕስ",
    attendees: "ተሳታፊዎች",
    location: "የስብሰባ ቦታ / አዳራሽ",
    meetingDate: "ቀን እና ሰዓት",
    agenda: "የስብሰባ አጀንዳ",
    minutes: "የስብሰባ ውሳኔዎች እና ቃለ ጉባኤ",
    statusScheduled: "የተቀጠረ",
    statusCompleted: "የተጠናቀቀ",
    noMeetingsFound: "ምንም ስብሰባዎች አልተገኙም።",
  },
  socialOutreach: {
    title: "የማህበራዊ ሚዲያ እና የቴሌግራም መልእክቶች",
    subtitle: "አዳዲስ የፕሮጀክት ማስታወቂያዎችን፣ ቅናሾችን እና የሳይት ጉብኝት ጥሪዎችን ወደ ቴሌግራም ቻናል ይልኩ።",
    newBroadcast: "አዲስ መልእክት ላክ",
    searchBroadcasts: "መልእክቶችን ይፈልጉ...",
    allBroadcasts: "ሁሉም የተላኩ መልእክቶች",
    campaignTitle: "የመልእክቱ ርዕስ",
    channel: "ቻናል",
    audience: "የደረሰበት የደንበኛ ብዛት",
    linkClicks: "የሊንክ ክሊኮች ብዛት",
    outcomeStatus: "የመላክ ሁኔታ",
    viewDetails: "ዝርዝር ይመልከቱ",
    noBroadcastsFound: "ምንም የተላኩ መልእክቶች አልተገኙም።",
  },
  language: {
    selectLanguage: "ቋንቋ",
    english: "English",
    amharic: "አማርኛ",
  },
  calendar: {
    selectDate: "ቀን ይምረጡ",
    dualCalendar: "ድርብ የቀን መቁጠሪያ",
    ethiopian: "የኢትዮጵያ (ዓ.ም)",
    gregorian: "ጎርጎሪዮሳዊ (GC)",
    today: "ዛሬ",
    tomorrow: "ነገ",
    hold14d: "የ14 ቀናት የመያዣ ጊዜ",
    selected: "የተመረጠ",
    clearDate: "ቀን አጥፋ",
    dateAndTime: "ቀን እና ሰዓት",
    deadline: "የመጨረሻ ቀን",
    expiryDate: "የሚያበቃበት ቀን",
    dueDate: "የመክፈያ ቀን",
    signingDate: "የተፈረመበት ቀን",
    effectiveDate: "የሚፀናበት ቀን",
  },
  common: {
    unnamedUser: "ስም የሌለው ተጠቃሚ", // TODO: review-am
    save: "አስቀምጥ",
    cancel: "ተወው",
    close: "ዝጋ",
    retry: "እንደገና ሞክር",
  },
  today: {
    title: "ዛሬ",
    subtitleMine: "የእርስዎን ትኩረት የሚጠብቁ ሁሉ፣ አጣዳፊው በቅድሚያ።",
    subtitleTeam: "የቡድንዎን ትኩረት የሚጠብቁ ሁሉ፣ አጣዳፊው በቅድሚያ።",
    refresh: "አድስ",
    loadFailed: "ዝርዝርዎን መጫን አልተቻለም።",
    actionFailed: "ተግባሩ አልተሳካም።",
    taskCompleted: "ተግባሩ እንደተጠናቀቀ ተመዝግቧል።",
    emptyTitle: "ሁሉንም አጠናቅቀዋል",
    emptyDescription:
      "ያለፈበት ክትትል የለም፣ ለዛሬ የተያዘ ቀጠሮ የለም፣ በቅርቡ የሚያበቃ መያዣም የለም።",
    accessTitle: "ለሚና ዎ «ዛሬ» አይገኝም",
    accessMessage: "መለያዎ መዝገቦችን እና ክትትሎችን የማንበብ ፈቃድ የለውም።",
    overdueBy: "ያለፈበት",
    kindOverdueFollowUp: "ክትትል",
    kindTask: "ተግባር",
    kindMeeting: "ቀጠሮ",
    kindSiteVisit: "የቦታ ጉብኝት",
    kindNewLead: "አዲስ ደንበኛ",
    kindExpiringHold: "መያዣ ሊያበቃ",
    actionLogOutcome: "ውጤቱን መዝግብ",
    actionCompleteTask: "እንደተጠናቀቀ ምልክት አድርግ",
    actionConfirmVisit: "ጉብኝቱን መዝግብ",
    actionCallLead: "ደውል",
    actionReviewHold: "መያዣውን ገምግም",
    actionOpenRecord: "ክፈት",
  },
  workspace: {
    justNow: "አሁን",
    minuteShort: "ደ",
    hourShort: "ሰ",
    dayShort: "ቀ",
    waiting: "በመጠባበቅ ላይ",
    waitingForFirstContact: "እስካሁን የመጀመሪያ ግንኙነት አልተደረገም",
    timeToFirstContact: "እስከ መጀመሪያው ግንኙነት የወሰደው ጊዜ",
    responseTime: "የምላሽ ጊዜ",
    nextAction: "ቀጣይ ተግባር",
    noNextAction: "ቀጣይ ተግባር የለም",
    setNextAction: "ቀጣይ ተግባር አስቀምጥ",
    noDueDate: "የመጨረሻ ቀን የለም",
    nextActionTitle: "ቀጥሎ ምን ይደረጋል?",
    nextStepLabel: "ቀጣይ እርምጃ",
    nextStepPlaceholder: "ለምሳሌ፦ ስለ ሶስት መኝታ ቤቱ መልሶ መደወል",
    nextActionTitleRequired: "ከማስቀመጥዎ በፊት ቀጣዩን እርምጃ ይግለጹ።",
    nextActionDueRequired: "ለቀጣዩ እርምጃ ቀን ይምረጡ።",
    dueLabel: "የመጨረሻ ቀን",
    tomorrow: "ነገ",
    outcomeLabel: "ምን ተፈጠረ? (በፈቃደኝነት)",
    outcomePlaceholder:
      "ስልክ ወይም ዋትስአፕ መክፈት ግንኙነት መደረጉን አያረጋግጥም — ገዢው በትክክል ያለውን ይመዝግቡ።",
    saveNextAction: "ቀጣዩን እርምጃ አስቀምጥ",
    skipForNow: "ለአሁን ዝለል",
    nextActionSaved: "ቀጣዩ እርምጃ ተያዘ።",
    nextActionFailed: "ቀጣዩን እርምጃ ማስቀመጥ አልተቻለም።",
  },
  smartLists: {
    groupLabel: "ብልጥ ዝርዝሮች",
    all: "ሁሉም",
    myScope: "የእኔ መዝገቦች",
    teamScope: "የቡድን መዝገቦች",
    saveView: "ይህን እይታ አስቀምጥ",
    savedViewName: "ለዚህ እይታ ስም ይስጡ",
    deleteSaved: "የተቀመጠውን እይታ ሰርዝ",
    savedCreated: "እይታው ተቀምጧል።",
    savedDeleted: "እይታው ተሰርዟል።",
    savedFailed: "ይህን እይታ ማስቀመጥ አልተቻለም።",
    newUncontacted: "አዲስ እና ያልተገናኙ",
    noContact7d: "በ7 ቀናት ውስጥ ግንኙነት ያልተደረገ",
    visitNoFollowUp: "ጉብኝት ተደርጓል፣ ክትትል የለም",
    noNextAction: "ቀጣይ ተግባር የለም",
    hotDeals: "ትኩስ ስምምነቶች",
  },
  palette: {
    title: "መዝገቦችን ፈልግ",
    placeholder: "በስም፣ በስልክ ወይም በክፍል ቁጥር ይፈልጉ…",
    prompt: "ለመፈለግ ቢያንስ ሁለት ፊደል ይጻፉ።",
    noResults: "ምንም አልተገኘም ለ",
    failed: "ፍለጋው አልተሳካም።",
    forbidden: "መዝገቦችን የመፈለግ ፈቃድ የለዎትም።",
    deniedKinds: "በፈቃድዎ ምክንያት የተደበቀ",
    hintNavigate: "ለመንቀሳቀስ",
    hintOpen: "ለመክፈት",
    hintClose: "ለመዝጋት",
    kindLead: "ደንበኛ አመልካች",
    kindCustomer: "ደንበኛ",
    kindDeal: "ስምምነት",
    kindUnit: "ክፍል",
  },
  drawer: {
    openFullRecord: "ሙሉ መዝገቡን ክፈት",
  },
  quickActions: {
    groupLabel: "የግንኙነት ተግባራት",
    call: "ደውል",
    sms: "ኤስኤምኤስ",
    telegram: "ቴሌግራም",
    whatsapp: "ዋትስአፕ",
    logOutcome: "ውጤቱን መዝግብ",
    logOutcomeHint:
      "ስልክ ወይም የመልዕክት መተግበሪያ መክፈት ግንኙነት መደረጉን አይመዘግብም። በትክክል ካነጋገሩዋቸው በኋላ «ውጤቱን መዝግብ»ን ይጠቀሙ።",
    noPhone: "የተመዘገበ ስልክ ቁጥር የለም",
  },
  timeline: {
    title: "የእንቅስቃሴ ታሪክ",
    empty: "ለዚህ ደንበኛ እስካሁን ምንም አልተመዘገበም።",
    loadFailed: "የእንቅስቃሴ ታሪኩን መጫን አልተቻለም።",
    loadMore: "የቀደመውን እንቅስቃሴ ጫን",
    forbidden: "ይህን ታሪክ የማየት ፈቃድ የለዎትም።",
    includesLeadHistory: "የአመልካች ታሪክን ያካትታል",
    fromLead: "ከአመልካች",
    kindCall: "ጥሪ",
    kindSms: "መልዕክት",
    kindMeeting: "ቀጠሮ",
    kindSiteVisit: "ጉብኝት",
    kindNote: "ማስታወሻ",
    kindDocument: "ሰነድ",
    kindStageChange: "ደረጃ",
  },
  duplicates: {
    checking: "ተመሳሳይ መዝገብ በመፈተሽ ላይ…",
    oneMatch: "ይህ ቁጥር አስቀድሞ ተመዝግቧል",
    manyMatches: "ይህ ቁጥር ካሉ መዝገቦች ጋር ይመሳሰላል",
  },
  holds: {
    title: "ጊዜያዊ መያዣ",
    place: "መያዣ አድርግ",
    placed: "መያዣው ተደርጓል።",
    placeFailed: "መያዣውን ማድረግ አልተቻለም።",
    customer: "ደንበኛ",
    customerRequired: "መያዣ ከማድረግዎ በፊት ደንበኛ ይምረጡ።",
    selectCustomer: "ደንበኛ ይምረጡ…",
    period: "የመያዣ ጊዜ",
    deposit: "ቅድሚያ ክፍያ",
    days: "ቀናት",
    expiresIn: "የሚያበቃው በ",
    expired: "መያዣው አብቅቷል",
    countdownLabel: "የመያዣ ቆጠራ",
    notAvailable: "ይህ ክፍል ለመያዣ ክፍት አይደለም።",
    unknownCustomer: "ያልታወቀ ደንበኛ",
  },
  costSheet: {
    title: "የወጪ ዝርዝር",
    preview: "ክፍያዎችን ቅድመ-እይታ",
    download: "PDF አውርድ",
    issued: "የወጪ ዝርዝሩ ተሰጥቷል።",
    loadFailed: "የወጪ ዝርዝሩን ማዘጋጀት አልተቻለም።",
    total: "ጠቅላላ የሚከፈል",
    exempt: "ከታክስ ነፃ",
    unconfirmedNotice:
      "አንዳንድ ክፍያዎች ለዚህ ከተማ ተመናቸው ስላልተረጋገጠ በዜሮ ታይተዋል።",
  },
  unitFilters: {
    title: "ማጣሪያዎች",
    budget: "ከፍተኛ በጀት",
    type: "ዓይነት",
    minArea: "ዝቅተኛ ስፋት (ካሬ ሜትር)",
    maxArea: "ከፍተኛ ስፋት (ካሬ ሜትር)",
    floor: "ወለል",
    status: "ሁኔታ",
    allTypes: "ሁሉም ዓይነቶች",
    allFloors: "ሁሉም ወለሎች",
    allStatuses: "ሁሉም ሁኔታዎች",
    clear: "ማጣሪያዎችን አጽዳ",
    resultCount: "ክፍሎች ተገኝተዋል",
    noMatches: "በእነዚህ ማጣሪያዎች ምንም ክፍል አልተገኘም።",
    liveConnected: "ቀጥታ",
    liveDisconnected: "ከመስመር ውጭ",
  },
  bottomNav: {
    label: "ዋና አሰሳ",
    today: "ዛሬ",
    pipeline: "የሽያጭ ሂደት",
    add: "ጨምር",
    inventory: "ንብረት",
    search: "ፈልግ",
  },
  create: {
    title: "አዲስ ፍጠር",
    lead: "አዲስ ደንበኛ አመልካች",
    customer: "አዲስ ደንበኛ",
    deal: "አዲስ ስምምነት",
    task: "አዲስ ተግባር",
    meeting: "አዲስ ቀጠሮ",
  },
  offline: {
    offlineTitle: "ከመስመር ውጭ ነዎት",
    offlineDetail: "የጻፉት በዚህ መሣሪያ ላይ ተቀምጧል፤ ምንም አይጠፋም።",
    draftTitle: "ያልተላከ ረቂቅ",
    draftDetail: "የዚህ ቅጽ የተቀመጠ ረቂቅ አለዎት።",
    queuedTitle: "ለመላክ በመጠባበቅ ላይ",
    queuedDetail: "ወደ መስመር ሲመለሱ በራሱ ይላካል።",
    sendingTitle: "በመላክ ላይ…",
    sendingDetail: "ለውጦችዎ እየተላኩ ነው።",
    failedTitle: "መላክ አልተቻለም",
    failedDetail: "ያስገቡት በዚህ መሣሪያ ተቀምጧል። እንደገና ይሞክሩ።",
    attempts: "ሙከራዎች",
    restore: "ረቂቁን መልስ",
    discard: "አስወግድ",
    discardQueued: "ያልተላከውን አስወግድ",
  },
  unitMatch: {
    title: "ተዛማጅ ክፍሎች",
    noPreferences:
      "እስካሁን የዚህ ገዢ ምርጫዎች በቦታ ጉብኝት አልተመዘገቡም፤ ስለዚህ የሚዛመድ ነገር የለም።",
    loadFailed: "ተዛማጅ ክፍሎችን መጫን አልተቻለም።",
    score: "ተዛማጅነት",
    reasons: "ለምን እንደሚስማማ",
    warnings: "ትኩረት የሚሹ",
    empty: "ከእነዚህ ምርጫዎች ጋር የሚስማማ ክፍት ክፍል የለም።",
  },
};
