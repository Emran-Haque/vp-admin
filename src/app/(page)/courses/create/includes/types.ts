export type MaterialKind = "pdf" | "video" | "mcq";

export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  correctIndex: number | null;
  /** Shown to the student after answering. Carried through every save so an
   *  edit never wipes an explanation written on the MCQ page or in a CSV. */
  explanation: string;
  /** This question's own marks as typed; empty = the exam's default. */
  marks: string;
  imageUrl: string | null;
  imageFile: File | null;
  imageAltText: string;
  removeImage: boolean;
};

export type MaterialDraft = {
  id: string;
  kind: MaterialKind;
  title: string;
  file?: File | null;
  driveLink?: string;
  videoUrl?: string;
  quizId?: number | null;
  questions?: QuizQuestion[];
};

export type BasicInfo = {
  name: string;
  shortDescription: string;
  fullDescription: string;
  whyNeeded: string;
  category: string;
  unitIds: number[];
  optionalEnabled: boolean;
  optionalSubjects: string[];
  optionalCommonMarks: string;
  optionalChoiceMarks: string;
  level: string;
  price: string;
  discountAmount: string;
  isFree: boolean;
  accessGrantsEnabled: boolean;
  accessTargets: { type: "course" | "exam_batch"; id: number }[];
  verificationRequired: boolean;
  duration: string;
  batchStartDate: string;
  classStartDate: string;
  totalClasses: string;
  totalQuizzes: string;
  totalAssignments: string;
  /** SMS inactivity-reminder window in days: "0" = off, "1"/"2"/"3". */
  inactivityReminderDays: string;
  telegramGroupLink: string;
  telegramGroupChatId: number | null;
  telegramGroupTitle: string;
  telegramGroupConnectCode: string;
  telegramGroupConnectedAt: string | null;
  promoVideoUrl: string;
  syllabusDriveLink: string;
  teacherIds: string[];
  /** "offline" = classroom batch: students see the routine and marks only. */
  deliveryMode: "online" | "offline";
  venue: string;
  scheduleText: string;
  branchName: string;
  roomNumber: string;
  mapUrl: string;
  classDays: string[];
  classStartTime: string;
  classEndTime: string;
  enrollmentDeadline: string;
  batchEndDate: string;
  seatCapacity: string;
  contactName: string;
  contactPhone: string;
};

export type CourseFiles = {
  thumbnail: File | null;
  coverImage: File | null;
  promoVideoThumbnail: File | null;
  syllabusPdf: File | null;
};

export type SubjectDraft = { id: string; name: string; description: string };
export type FaqDraft = { id: string; question: string; answer: string };
