"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { usePermissions } from "@/hooks/use-permissions";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import WizardHeader from "./includes/wizard-header";
import StepBasicInfo from "./includes/step-basic-info";
import StepMaterials, { validateMaterials } from "./includes/step-materials";
import StepSubjectsFaqs from "./includes/step-subjects-faqs";
import StepReview from "./includes/step-review";
import WizardFooter from "./includes/wizard-footer";
import type { CourseWizardStep } from "./includes/wizard-header";
import { useCreateCourseMutation, useUpdateCourseMutation, type Course } from "@/redux/api/coursesApi";
import { useCreateCourseSubjectMutation } from "@/redux/api/courseSubjectsApi";
import { useCreateFaqMutation } from "@/redux/api/contentApi";
import { useCreateCourseMaterialMutation } from "@/redux/api/courseMaterialsApi";
import {
  useCreateExamMutation,
  useAddExamQuestionsMutation,
  useUpdateQuestionImageMutation,
  usePublishExamMutation,
} from "@/redux/api/examsApi";
import { extractErrorMessage } from "@/lib/api-error";
import { offerPreview } from "@/lib/offer-pricing";
import { serializeIncludes, type IncludeDraft } from "@/lib/rich-text";
import type { BasicInfo, CourseFiles, MaterialDraft, QuizQuestion, SubjectDraft, FaqDraft } from "./includes/types";
import { validateOfflineBatchInfo } from "./includes/offline-batch-validation";

const optionLetters = ["A", "B", "C", "D"] as const;

const emptyBasicInfo: BasicInfo = {
  name: "",
  shortDescription: "",
  fullDescription: "",
  whyNeeded: "",
  category: "",
  unitIds: [],
  optionalEnabled: false,
  optionalSubjects: [],
  optionalCommonMarks: "80",
  optionalChoiceMarks: "20",
  level: "",
  price: "",
  discountAmount: "",
  isFree: false,
  accessGrantsEnabled: false,
  accessTargets: [],
  verificationRequired: false,
  duration: "",
  batchStartDate: "",
  classStartDate: "",
  totalClasses: "",
  totalQuizzes: "",
  totalAssignments: "",
  inactivityReminderDays: "0",
  telegramGroupLink: "",
  telegramGroupChatId: null,
  telegramGroupTitle: "",
  telegramGroupConnectCode: "",
  telegramGroupConnectedAt: null,
  promoVideoUrl: "",
  syllabusDriveLink: "",
  teacherIds: [],
  deliveryMode: "online",
  venue: "",
  scheduleText: "",
  branchName: "",
  roomNumber: "",
  mapUrl: "",
  classDays: [],
  classStartTime: "",
  classEndTime: "",
  enrollmentDeadline: "",
  batchEndDate: "",
  seatCapacity: "",
  contactName: "",
  contactPhone: "",
};

const emptyFiles: CourseFiles = {
  thumbnail: null,
  coverImage: null,
  promoVideoThumbnail: null,
  syllabusPdf: null,
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CourseCreateFromUrl />
    </Suspense>
  );
}

/** "অফলাইন ব্যাচ" → নতুন ব্যাচ links here with ?mode=offline preselected. */
function CourseCreateFromUrl() {
  const offline = useSearchParams().get("mode") === "offline";
  return <CourseCreateWizard initialMode={offline ? "offline" : "online"} />;
}

function CourseCreateWizard({ initialMode }: { initialMode: BasicInfo["deliveryMode"] }) {
  const { hasPermission, isAdmin } = usePermissions();
  const offlineOnly =
    hasPermission("can_manage_offline_batches") && !hasPermission("can_create_course");
  const [step, setStep] = useState<CourseWizardStep>(1);
  const [basicInfo, setBasicInfo] = useState<BasicInfo>({
    ...emptyBasicInfo,
    deliveryMode: offlineOnly ? "offline" : initialMode,
  });
  const [files, setFiles] = useState<CourseFiles>(emptyFiles);
  const [materials, setMaterials] = useState<MaterialDraft[]>([]);
  const [subjects, setSubjects] = useState<SubjectDraft[]>([]);
  const [faqs, setFaqs] = useState<FaqDraft[]>([]);
  const [includes, setIncludes] = useState<IncludeDraft[]>([]);
  const [includesTitle, setIncludesTitle] = useState("");

  // Once the course is first saved (draft or published) we keep updating the same
  // record instead of creating a new one on every subsequent draft save.
  const [courseId, setCourseId] = useState<number | null>(null);
  const [persistedSubjectIds, setPersistedSubjectIds] = useState<string[]>([]);
  const [persistedFaqIds, setPersistedFaqIds] = useState<string[]>([]);
  // Maps local (client-generated) material/question ids to the backend record
  // id once persisted, so re-saving a draft doesn't create duplicates.
  const [persistedMaterialIds, setPersistedMaterialIds] = useState<Record<string, number>>({});
  const [persistedExamIds, setPersistedExamIds] = useState<Record<string, number>>({});
  const [persistedQuestionIds, setPersistedQuestionIds] = useState<Record<string, number>>({});
  /** Questions whose picture is up, so a retry after a failed upload sends only the rest. */
  const [uploadedImageIds, setUploadedImageIds] = useState<Record<string, true>>({});

  const [published, setPublished] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<"draft" | "publish">("draft");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [draftMessage, setDraftMessage] = useState<string | null>(null);

  const [createCourse] = useCreateCourseMutation();
  const [updateCourse] = useUpdateCourseMutation();
  const [createCourseSubject] = useCreateCourseSubjectMutation();
  const [createFaq] = useCreateFaqMutation();
  const [createCourseMaterial] = useCreateCourseMaterialMutation();
  const [createExam] = useCreateExamMutation();
  const [addExamQuestions] = useAddExamQuestionsMutation();
  const [updateQuestionImage] = useUpdateQuestionImageMutation();
  const [publishExam] = usePublishExamMutation();

  const handleSubmit = async (isPublished: boolean): Promise<boolean> => {
    setSubmittingAction(isPublished ? "publish" : "draft");
    setIsSubmitting(true);
    setSubmitError(null);
    setDraftMessage(null);

    // Block saving materials still carrying their default title, or a quiz question
    // with no correct answer marked.
    const materialError = validateMaterials(materials);
    if (materialError) {
      setSubmitError(materialError);
      requestAnimationFrame(() =>
        document.getElementById("course-save-error")?.scrollIntoView({ block: "center" }),
      );
      setIsSubmitting(false);
      return false;
    }
    const offlineError = validateOfflineBatchInfo(basicInfo, { requirePublishReady: isPublished });
    if (offlineError) {
      setSubmitError(offlineError);
      setIsSubmitting(false);
      return false;
    }
    if (isAdmin && !basicInfo.isFree && basicInfo.accessGrantsEnabled && !basicInfo.accessTargets.length) {
      setSubmitError("অতিরিক্ত অ্যাক্সেস চালু থাকলে অন্তত একটি কোর্স বা পরীক্ষা ব্যাচ নির্বাচন করুন।");
      setIsSubmitting(false);
      return false;
    }

    const formData = new FormData();
    formData.append("title", basicInfo.name);
    formData.append("category", basicInfo.category);
    formData.append("short_description", basicInfo.shortDescription);
    formData.append("full_description", basicInfo.fullDescription);
    formData.append("why_needed", basicInfo.whyNeeded);
    formData.append("includes_title", includesTitle);
    // Multipart cannot carry a nested list, so it goes as JSON text; the
    // API's IncludesField accepts either form.
    formData.append("includes", JSON.stringify(serializeIncludes(includes)));
    formData.append("level", basicInfo.level);
    const pricing = offerPreview(basicInfo.price, basicInfo.discountAmount);
    formData.append("price", basicInfo.isFree ? "0" : String(pricing.salePrice));
    formData.append("discount_amount", basicInfo.isFree ? "0" : String(pricing.discountAmount));
    formData.append("is_free", String(basicInfo.isFree));
    if (isAdmin) {
      formData.append("unit_ids", JSON.stringify(basicInfo.unitIds));
      formData.append("optional_enabled", String(basicInfo.optionalEnabled));
      formData.append("optional_subjects", JSON.stringify(basicInfo.optionalSubjects));
      formData.append("optional_common_marks", basicInfo.optionalCommonMarks);
      formData.append("optional_choice_marks", basicInfo.optionalChoiceMarks);
      formData.append("access_grants_enabled", String(basicInfo.isFree ? false : basicInfo.accessGrantsEnabled));
      formData.append("access_targets", JSON.stringify(basicInfo.isFree ? [] : basicInfo.accessTargets));
    }
    formData.append("verification_required", String(basicInfo.verificationRequired));
    formData.append("is_published", String(isPublished));
    formData.append("duration", basicInfo.duration);
    if (basicInfo.batchStartDate) formData.append("batch_start_date", basicInfo.batchStartDate);
    if (basicInfo.classStartDate) formData.append("class_start_date", basicInfo.classStartDate);
    formData.append("total_classes", basicInfo.totalClasses || "0");
    formData.append("inactivity_reminder_days", basicInfo.inactivityReminderDays || "0");
    formData.append("delivery_mode", basicInfo.deliveryMode);
    formData.append("venue", basicInfo.deliveryMode === "offline" ? basicInfo.venue : "");
    formData.append(
      "schedule_text",
      basicInfo.deliveryMode === "offline" ? basicInfo.scheduleText : "",
    );
    formData.append("branch_name", basicInfo.deliveryMode === "offline" ? basicInfo.branchName : "");
    formData.append("room_number", basicInfo.deliveryMode === "offline" ? basicInfo.roomNumber : "");
    formData.append("map_url", basicInfo.deliveryMode === "offline" ? basicInfo.mapUrl : "");
    formData.append("class_days", JSON.stringify(basicInfo.deliveryMode === "offline" ? basicInfo.classDays : []));
    formData.append("class_start_time", basicInfo.deliveryMode === "offline" ? basicInfo.classStartTime : "");
    formData.append("class_end_time", basicInfo.deliveryMode === "offline" ? basicInfo.classEndTime : "");
    formData.append("enrollment_deadline", basicInfo.deliveryMode === "offline" ? basicInfo.enrollmentDeadline : "");
    formData.append("batch_end_date", basicInfo.deliveryMode === "offline" ? basicInfo.batchEndDate : "");
    formData.append("seat_capacity", basicInfo.deliveryMode === "offline" ? basicInfo.seatCapacity : "");
    formData.append("contact_name", basicInfo.deliveryMode === "offline" ? basicInfo.contactName : "");
    formData.append("contact_phone", basicInfo.deliveryMode === "offline" ? basicInfo.contactPhone : "");
    formData.append("total_quizzes", basicInfo.totalQuizzes || "0");
    formData.append("total_assignments", basicInfo.totalAssignments || "0");
    formData.append("telegram_group_link", basicInfo.telegramGroupLink || "");
    if (basicInfo.promoVideoUrl) formData.append("promo_video_url", basicInfo.promoVideoUrl);
    if (basicInfo.syllabusDriveLink) formData.append("syllabus_drive_link", basicInfo.syllabusDriveLink);
    for (const teacherId of basicInfo.teacherIds) formData.append("teachers", teacherId);
    if (files.thumbnail) formData.append("thumbnail", files.thumbnail);
    if (files.coverImage) formData.append("cover_image", files.coverImage);
    if (files.promoVideoThumbnail) formData.append("promo_video_thumbnail", files.promoVideoThumbnail);
    if (files.syllabusPdf) formData.append("syllabus_pdf", files.syllabusPdf);

    let course: Course;
    try {
      course = courseId
        ? await updateCourse({ id: courseId, data: formData }).unwrap()
        : await createCourse(formData).unwrap();
      setCourseId(course.id);
      setBasicInfo((prev) => ({
        ...prev,
        telegramGroupLink: course.telegram_group_link || prev.telegramGroupLink,
        telegramGroupChatId: course.telegram_group_chat_id,
        telegramGroupTitle: course.telegram_group_title || "",
        telegramGroupConnectCode: course.telegram_group_connect_code || "",
        telegramGroupConnectedAt: course.telegram_group_connected_at,
      }));
    } catch (err) {
      console.error("Failed to save course:", err);
      setSubmitError(`কোর্স সংরক্ষণ করা যায়নি: ${extractErrorMessage(err)}`);
      setIsSubmitting(false);
      return false;
    }

    const newSubjects = subjects.filter((s) => !persistedSubjectIds.includes(s.id));
    for (const s of newSubjects) {
      try {
        await createCourseSubject({
          course: course.id,
          name: s.name,
          description: s.description,
          ordering: subjects.indexOf(s),
        }).unwrap();
        setPersistedSubjectIds((prev) => [...prev, s.id]);
      } catch (err) {
        console.error(`Failed to add subject "${s.name}":`, err);
        setSubmitError(`সাবজেক্ট "${s.name}" যোগ করা যায়নি: ${extractErrorMessage(err)}`);
        setIsSubmitting(false);
        return false;
      }
    }

    const newFaqs = faqs.filter((f) => !persistedFaqIds.includes(f.id));
    for (const f of newFaqs) {
      try {
        await createFaq({
          question: f.question,
          answer: f.answer,
          category: "general",
          related_course: course.id,
          related_book: null,
          ordering: faqs.indexOf(f),
          is_active: true,
        }).unwrap();
        setPersistedFaqIds((prev) => [...prev, f.id]);
      } catch (err) {
        console.error(`Failed to add FAQ "${f.question}":`, err);
        setSubmitError(`FAQ "${f.question}" যোগ করা যায়নি: ${extractErrorMessage(err)}`);
        setIsSubmitting(false);
        return false;
      }
    }

    // One request for every question of a quiz, then one per picture. Sending
    // them one by one made a 50-question quiz 50 requests and 50 regrades.
    const persistQuizQuestions = async (examId: number, questions: QuizQuestion[]) => {
      const serverIds: Record<string, number> = { ...persistedQuestionIds };
      const pending = questions
        .map((q, i) => ({ q, order: i + 1 }))
        .filter(({ q }) => !serverIds[q.id] && q.question.trim());
      if (pending.length > 0) {
        const created = await addExamQuestions({
          examId,
          questions: pending.map(({ q, order }) => ({
            question_text: q.question,
            image_alt_text: q.imageAltText,
            option_a: q.options[0] ?? "",
            option_b: q.options[1] ?? "",
            option_c: q.options[2] ?? "",
            option_d: q.options[3] ?? "",
            correct_option: optionLetters[q.correctIndex ?? 0],
            explanation: q.explanation.trim(),
            // Blank = the exam default, so a typed or CSV mark is only sent when set.
            ...(q.marks.trim() ? { marks: q.marks.trim() } : {}),
            order,
          })),
        }).unwrap();
        const added: Record<string, number> = {};
        pending.forEach(({ q }, i) => {
          added[q.id] = created[i].id;
        });
        Object.assign(serverIds, added);
        setPersistedQuestionIds((prev) => ({ ...prev, ...added }));
      }
      for (const q of questions) {
        if (!q.imageFile || !serverIds[q.id] || uploadedImageIds[q.id]) continue;
        await updateQuestionImage({ id: serverIds[q.id], file: q.imageFile, altText: q.imageAltText }).unwrap();
        setUploadedImageIds((prev) => ({ ...prev, [q.id]: true }));
      }
    };

    for (const item of materials) {
      try {
        const existingMaterialId = persistedMaterialIds[item.id];
        if (existingMaterialId) {
          if (item.kind === "mcq") {
            const examId = persistedExamIds[item.id];
            if (examId) {
              await persistQuizQuestions(examId, item.questions ?? []);
              if ((item.questions ?? []).some((q) => q.question.trim())) {
                await publishExam(examId).unwrap();
              }
            }
          }
          continue;
        }

        if (item.kind === "video") {
          const createdMaterial = await createCourseMaterial({
            course: course.id,
            title: item.title,
            kind: "video",
            video_url: item.videoUrl || "",
          }).unwrap();
          setPersistedMaterialIds((prev) => ({ ...prev, [item.id]: createdMaterial.id }));
        } else if (item.kind === "pdf") {
          let createdMaterial;
          if (item.file) {
            const materialForm = new FormData();
            materialForm.append("course", String(course.id));
            materialForm.append("title", item.title);
            materialForm.append("kind", "pdf");
            materialForm.append("file", item.file);
            createdMaterial = await createCourseMaterial(materialForm).unwrap();
          } else {
            createdMaterial = await createCourseMaterial({
              course: course.id,
              title: item.title,
              kind: "pdf",
              drive_link: item.driveLink || "",
            }).unwrap();
          }
          setPersistedMaterialIds((prev) => ({ ...prev, [item.id]: createdMaterial.id }));
        } else {
          let examId = item.quizId || persistedExamIds[item.id];
          if (!examId) {
            const createdExam = await createExam({
              course: course.id,
              title: item.title,
              duration_minutes: 30,
            }).unwrap();
            examId = createdExam.id;
            setPersistedExamIds((prev) => ({ ...prev, [item.id]: createdExam.id }));
            await persistQuizQuestions(createdExam.id, item.questions ?? []);
            if ((item.questions ?? []).some((q) => q.question.trim())) {
              await publishExam(createdExam.id).unwrap();
            }
          }
          const createdMaterial = await createCourseMaterial({
            course: course.id,
            title: item.title,
            kind: "mcq",
            quiz: examId,
          }).unwrap();
          setPersistedMaterialIds((prev) => ({ ...prev, [item.id]: createdMaterial.id }));
        }
      } catch (err) {
        console.error(`Failed to add material "${item.title}":`, err);
        setSubmitError(`ম্যাটেরিয়াল "${item.title}" যোগ করা যায়নি: ${extractErrorMessage(err)}`);
        setIsSubmitting(false);
        return false;
      }
    }

    setIsSubmitting(false);
    if (isPublished) {
      setPublished(true);
    } else {
      setDraftMessage(`"${basicInfo.name || "কোর্স"}" খসড়া হিসেবে সংরক্ষণ করা হয়েছে।`);
    }
    return true;
  };

  const handleNext = async () => {
    if (step === 3) {
      const saved = await handleSubmit(false);
      if (!saved) return;
    }
    setStep((s) => (s < 4 ? ((s + 1) as CourseWizardStep) : s));
  };

  return (
    <div className="flex flex-col gap-7">
      <WizardHeader step={step} onStepChange={setStep} />

      {isSubmitting && (
        <p className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-center text-sm text-slate-400">
          সংরক্ষণ করা হচ্ছে…
        </p>
      )}

      {Boolean(submitError) && (
        <div id="course-save-error" role="alert" className="flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red-500" />
          <p className="text-sm text-red-500">{submitError}</p>
        </div>
      )}

      {Boolean(draftMessage) && !published && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-500" />
          <p className="text-sm text-emerald-500">{draftMessage}</p>
        </div>
      )}

      {step === 1 && (
        <StepBasicInfo
          value={basicInfo}
          onChange={setBasicInfo}
          files={files}
          onFilesChange={setFiles}
          lockDeliveryMode={offlineOnly}
        />
      )}
      {step === 2 && <StepMaterials materials={materials} onChange={setMaterials} courseId={courseId ?? undefined} />}
      {step === 3 && (
        <StepSubjectsFaqs
          subjects={subjects}
          onSubjectsChange={setSubjects}
          faqs={faqs}
          onFaqsChange={setFaqs}
          teacherIds={basicInfo.teacherIds}
          onTeacherIdsChange={(teacherIds) => setBasicInfo({ ...basicInfo, teacherIds })}
          includes={includes}
          onIncludesChange={setIncludes}
          includesTitle={includesTitle}
          onIncludesTitleChange={setIncludesTitle}
        />
      )}
      {step === 4 && (
        <StepReview
          basicInfo={basicInfo}
          files={files}
          materials={materials}
          subjects={subjects}
          faqs={faqs}
          published={published}
        />
      )}

      <WizardFooter
        step={step}
        published={published}
        isSubmitting={isSubmitting}
        submittingAction={isSubmitting ? submittingAction : null}
        onPrev={() => setStep((s) => (s > 1 ? ((s - 1) as CourseWizardStep) : s))}
        onNext={handleNext}
        onSaveDraft={() => handleSubmit(false)}
        onPublish={() => handleSubmit(true)}
      />
    </div>
  );
}
