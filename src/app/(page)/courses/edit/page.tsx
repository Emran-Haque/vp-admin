"use client";
import { adminRoutes } from "@/lib/admin-routes";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import WizardHeader from "../create/includes/wizard-header";
import StepBasicInfo from "../create/includes/step-basic-info";
import StepMaterials, { validateMaterials } from "../create/includes/step-materials";
import StepSubjectsFaqs from "../create/includes/step-subjects-faqs";
import StepReview from "../create/includes/step-review";
import EditWizardFooter from "./includes/edit-wizard-footer";
import type { CourseWizardStep } from "../create/includes/wizard-header";
import { useGetCourseQuery, useUpdateCourseMutation, type Course } from "@/redux/api/coursesApi";
import {
  useGetCourseSubjectsQuery,
  useCreateCourseSubjectMutation,
  useUpdateCourseSubjectMutation,
  useDeleteCourseSubjectMutation,
} from "@/redux/api/courseSubjectsApi";
import {
  useGetFaqsQuery,
  useCreateFaqMutation,
  useUpdateFaqMutation,
  useDeleteFaqMutation,
} from "@/redux/api/contentApi";
import {
  useGetAllCourseMaterialsQuery,
  useCreateCourseMaterialMutation,
  useUpdateCourseMaterialMutation,
  useDeleteCourseMaterialMutation,
  type CourseMaterial,
  type MaterialKind,
} from "@/redux/api/courseMaterialsApi";
import {
  useCreateExamMutation,
  useUpdateExamMutation,
  useDeleteExamMutation,
  useSaveExamQuestionsMutation,
  useUpdateQuestionImageMutation,
  usePublishExamMutation,
  useLazyGetExamQuestionsQuery,
  type ExamQuestion,
} from "@/redux/api/examsApi";
import { extractErrorMessage } from "@/lib/api-error";
import { discountAmountFromLegacy, offerPreview, originalPriceFromOffer } from "@/lib/offer-pricing";
import { draftsFromIncludes, serializeIncludes, type IncludeDraft } from "@/lib/rich-text";
import ErrorState from "@/components/error-state";
import { PageLoader } from "@/components/loaders";
import CourseMcqAttemptSettings from "../view/includes/course-mcq-attempt-settings";
import type { BasicInfo, CourseFiles, MaterialDraft, QuizQuestion, SubjectDraft, FaqDraft } from "../create/includes/types";
import { validateOfflineBatchInfo } from "../create/includes/offline-batch-validation";
import { usePermissions } from "@/hooks/use-permissions";
import { isPersisted, saveQuestionPaper } from "../../mcq/create/includes/question-save";
import type { Question } from "../../mcq/create/includes/types";

/** A quiz question as the MCQ paper saver knows it, and back. */
const toPaperQuestion = (q: QuizQuestion): Question => ({
  id: q.id,
  text: q.question,
  options: q.options,
  correctIndex: q.correctIndex,
  explanation: q.explanation.trim(),
  marks: q.marks,
  imageUrl: q.imageUrl,
  imageFile: q.imageFile,
  imageAltText: q.imageAltText,
  removeImage: q.removeImage,
});
const fromPaperQuestion = (q: Question): QuizQuestion => ({
  id: q.id,
  question: q.text,
  options: q.options,
  correctIndex: q.correctIndex,
  explanation: q.explanation,
  marks: q.marks,
  imageUrl: q.imageUrl,
  imageFile: q.imageFile,
  imageAltText: q.imageAltText,
  removeImage: q.removeImage,
});

/** What a subject or FAQ is on the server, to send only the ones that changed. */
const subjectKey = (s: { name: string; description: string }, ordering: number) =>
  JSON.stringify([s.name, s.description, ordering]);
const faqKey = (f: { question: string; answer: string }, ordering: number) =>
  JSON.stringify([f.question, f.answer, ordering]);

const emptyFiles: CourseFiles = { thumbnail: null, coverImage: null, promoVideoThumbnail: null, syllabusPdf: null };

function toBasicInfo(course: Course): BasicInfo {
  return {
    name: course.title,
    shortDescription: course.short_description,
    fullDescription: course.full_description,
    whyNeeded: course.why_needed,
    category: String(course.category),
    unitIds: course.units ?? [],
    optionalEnabled: course.optional_enabled ?? false,
    optionalSubjects: course.optional_subjects ?? [],
    optionalCommonMarks: course.optional_common_marks ?? "80",
    optionalChoiceMarks: course.optional_choice_marks ?? "20",
    level: course.level,
    price: originalPriceFromOffer({
      price: course.price,
      oldPrice: course.old_price,
      discountAmount: course.discount_amount,
    }),
    discountAmount: discountAmountFromLegacy({
      price: course.price,
      oldPrice: course.old_price,
      discountAmount: course.discount_amount,
    }),
    isFree: course.is_free,
    accessGrantsEnabled: course.access_grants_enabled ?? false,
    accessTargets: (course.access_targets ?? []).map(({ type, id }) => ({ type, id })),
    verificationRequired: course.verification_required,
    duration: course.duration,
    batchStartDate: course.batch_start_date ?? "",
    classStartDate: course.class_start_date ?? "",
    totalClasses: String(course.total_classes),
    totalQuizzes: String(course.total_quizzes),
    totalAssignments: String(course.total_assignments),
    inactivityReminderDays: course.inactivity_reminder_days
      ? String(course.inactivity_reminder_days)
      : "0",
    telegramGroupLink: course.telegram_group_link || "",
    telegramGroupChatId: course.telegram_group_chat_id,
    telegramGroupTitle: course.telegram_group_title || "",
    telegramGroupConnectCode: course.telegram_group_connect_code || "",
    telegramGroupConnectedAt: course.telegram_group_connected_at,
    promoVideoUrl: course.promo_video_url,
    syllabusDriveLink: course.syllabus_drive_link,
    teacherIds: course.teachers.map(String),
    deliveryMode: course.delivery_mode === "offline" ? "offline" : "online",
    venue: course.venue ?? "",
    scheduleText: course.schedule_text ?? "",
    branchName: course.branch_name ?? "",
    roomNumber: course.room_number ?? "",
    mapUrl: course.map_url ?? "",
    classDays: course.class_days ?? [],
    classStartTime: course.class_start_time?.slice(0, 5) ?? "",
    classEndTime: course.class_end_time?.slice(0, 5) ?? "",
    enrollmentDeadline: course.enrollment_deadline ?? "",
    batchEndDate: course.batch_end_date ?? "",
    seatCapacity: course.seat_capacity == null ? "" : String(course.seat_capacity),
    contactName: course.contact_name ?? "",
    contactPhone: course.contact_phone ?? "",
  };
}

function toMaterialDrafts(
  materials: CourseMaterial[],
  questionsByExam: Map<number, ExamQuestion[]>
): MaterialDraft[] {
  return materials.map((m): MaterialDraft => {
    if (m.kind === "video") {
      return { id: String(m.id), kind: "video", title: m.title, videoUrl: m.video_url };
    }
    if (m.kind === "pdf") {
      return { id: String(m.id), kind: "pdf", title: m.title, file: null, driveLink: m.drive_link || "" };
    }
    const questions = (m.quiz != null ? questionsByExam.get(m.quiz) : undefined) ?? [];
    return {
      id: String(m.id),
      kind: "mcq",
      title: m.title,
      quizId: m.quiz ?? undefined,
      questions: questions.map(
        (q): QuizQuestion => ({
          id: String(q.id),
          question: q.question_text,
          imageUrl: q.image,
          imageFile: null,
          imageAltText: q.image_alt_text,
          removeImage: false,
          options: [q.option_a, q.option_b, q.option_c, q.option_d],
          correctIndex: (["A", "B", "C", "D"] as const).indexOf(q.correct_option),
          explanation: q.explanation ?? "",
          marks: q.marks ?? "",
        })
      ),
    };
  });
}

type OriginalMaterial = {
  id: number;
  kind: MaterialKind;
  title: string;
  ordering: number;
  videoUrl?: string;
  driveLink?: string;
  quizId?: number;
};

function PageContent() {
  const searchParams = useSearchParams();
  const courseId = Number(searchParams.get("id"));
  const { hasPermission, isAdmin } = usePermissions();
  const offlineOnly =
    hasPermission("can_manage_offline_batches") && !hasPermission("can_edit_course");

  const {
    data: course,
    isLoading: isLoadingCourse,
    isError: isCourseError,
    error: courseError,
  } = useGetCourseQuery(courseId, {
    skip: !courseId,
  });
  const { data: subjectsData, isLoading: isLoadingSubjects } = useGetCourseSubjectsQuery(
    { course: courseId },
    { skip: !courseId }
  );
  const { data: faqsData, isLoading: isLoadingFaqs } = useGetFaqsQuery(
    { related_course: courseId },
    { skip: !courseId },
  );
  const { data: materialsData, isLoading: isLoadingMaterials } = useGetAllCourseMaterialsQuery(
    { course: courseId },
    { skip: !courseId }
  );

  const [updateCourse] = useUpdateCourseMutation();
  const [createCourseSubject] = useCreateCourseSubjectMutation();
  const [updateCourseSubject] = useUpdateCourseSubjectMutation();
  const [deleteCourseSubject] = useDeleteCourseSubjectMutation();
  const [createFaq] = useCreateFaqMutation();
  const [updateFaq] = useUpdateFaqMutation();
  const [deleteFaq] = useDeleteFaqMutation();
  const [createCourseMaterial] = useCreateCourseMaterialMutation();
  const [updateCourseMaterial] = useUpdateCourseMaterialMutation();
  const [deleteCourseMaterial] = useDeleteCourseMaterialMutation();
  const [createExam] = useCreateExamMutation();
  const [updateExam] = useUpdateExamMutation();
  const [deleteExam] = useDeleteExamMutation();
  const [saveExamQuestions] = useSaveExamQuestionsMutation();
  const [updateQuestionImage] = useUpdateQuestionImageMutation();
  const [publishExam] = usePublishExamMutation();
  const [fetchExamQuestions] = useLazyGetExamQuestionsQuery();

  const [step, setStep] = useState<CourseWizardStep>(1);
  const [basicInfo, setBasicInfo] = useState<BasicInfo | null>(null);
  const [files, setFiles] = useState<CourseFiles>(emptyFiles);
  const [materials, setMaterials] = useState<MaterialDraft[]>([]);
  const [subjects, setSubjects] = useState<SubjectDraft[]>([]);
  const [faqs, setFaqs] = useState<FaqDraft[]>([]);
  const [includes, setIncludes] = useState<IncludeDraft[]>([]);
  const [includesTitle, setIncludesTitle] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const initializedRef = useRef(false);
  /** Saved subjects and FAQs by id, as subjectKey / faqKey. */
  const savedSubjectsRef = useRef<Map<string, string>>(new Map());
  const savedFaqsRef = useRef<Map<string, string>>(new Map());
  const originalMaterialsRef = useRef<OriginalMaterial[]>([]);
  /** Quizzes made on this page: each one's saved paper, to send only what changed. */
  const savedQuizPapersRef = useRef<Map<number, Map<string, string>>>(new Map());
  /** Quizzes of removed materials, deleted after their material. */
  const quizzesToDeleteRef = useRef<Set<number>>(new Set());
  /** A new quiz's exam, made by a save that then failed: the next save reuses it. */
  const createdQuizExamsRef = useRef<Map<string, number>>(new Map());

  const isLoading = isLoadingCourse || isLoadingSubjects || isLoadingFaqs || isLoadingMaterials;

  useEffect(() => {
    if (initializedRef.current || !course || !subjectsData || !faqsData || !materialsData) return;
    initializedRef.current = true;

    setBasicInfo(toBasicInfo(course));
    setIncludes(draftsFromIncludes(course.includes));
    setIncludesTitle(course.includes_title || "");

    const courseSubjects = subjectsData.results;
    setSubjects(courseSubjects.map((s) => ({ id: String(s.id), name: s.name, description: s.description })));
    savedSubjectsRef.current = new Map(courseSubjects.map((s) => [String(s.id), subjectKey(s, s.ordering)]));

    const courseFaqs = faqsData.results.filter((f) => f.related_course === courseId);
    setFaqs(courseFaqs.map((f) => ({ id: String(f.id), question: f.question, answer: f.answer })));
    savedFaqsRef.current = new Map(courseFaqs.map((f) => [String(f.id), faqKey(f, f.ordering)]));

    const materialsList = materialsData.results;
    const mcqMaterials = materialsList.filter((m) => m.kind === "mcq" && m.quiz != null);

    (async () => {
      const questionsByExam = new Map<number, ExamQuestion[]>();
      await Promise.all(
        mcqMaterials.map(async (m) => {
          if (m.quiz == null) return;
          try {
            const questions = await fetchExamQuestions(m.quiz).unwrap();
            questionsByExam.set(m.quiz, questions);
          } catch {
            questionsByExam.set(m.quiz, []);
          }
        })
      );

      setMaterials(toMaterialDrafts(materialsList, questionsByExam));
      originalMaterialsRef.current = materialsList.map((m) => ({
        id: m.id,
        kind: m.kind,
        title: m.title,
        ordering: m.ordering,
        videoUrl: m.video_url || "",
        driveLink: m.drive_link || "",
        quizId: m.quiz ?? undefined,
      }));
    })();
  }, [course, subjectsData, faqsData, materialsData, courseId, fetchExamQuestions]);

  const handleSave = async () => {
    if (!basicInfo) return;
    setIsSaving(true);
    setSaveError(null);
    setSaveMessage(null);

    // Block saving materials still carrying their default title, or a quiz question
    // with no correct answer marked.
    const materialError = validateMaterials(materials);
    if (materialError) {
      setSaveError(materialError);
      requestAnimationFrame(() =>
        document.getElementById("course-save-error")?.scrollIntoView({ block: "center" }),
      );
      setIsSaving(false);
      return;
    }
    const offlineError = validateOfflineBatchInfo(basicInfo);
    if (offlineError) {
      setSaveError(offlineError);
      setIsSaving(false);
      return;
    }
    if (isAdmin && !basicInfo.isFree && basicInfo.accessGrantsEnabled && !basicInfo.accessTargets.length) {
      setSaveError("অতিরিক্ত অ্যাক্সেস চালু থাকলে অন্তত একটি কোর্স বা পরীক্ষা ব্যাচ নির্বাচন করুন।");
      setIsSaving(false);
      return;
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
    formData.append("duration", basicInfo.duration);
    if (basicInfo.batchStartDate) formData.append("batch_start_date", basicInfo.batchStartDate);
    if (basicInfo.classStartDate) formData.append("class_start_date", basicInfo.classStartDate);
    formData.append("total_classes", basicInfo.totalClasses || "0");
    formData.append("total_quizzes", basicInfo.totalQuizzes || "0");
    formData.append("total_assignments", basicInfo.totalAssignments || "0");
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
    formData.append("telegram_group_link", basicInfo.telegramGroupLink || "");
    if (basicInfo.promoVideoUrl) formData.append("promo_video_url", basicInfo.promoVideoUrl);
    if (basicInfo.syllabusDriveLink) formData.append("syllabus_drive_link", basicInfo.syllabusDriveLink);
    for (const teacherId of basicInfo.teacherIds) formData.append("teachers", teacherId);
    if (files.thumbnail) formData.append("thumbnail", files.thumbnail);
    if (files.coverImage) formData.append("cover_image", files.coverImage);
    if (files.promoVideoThumbnail) formData.append("promo_video_thumbnail", files.promoVideoThumbnail);
    if (files.syllabusPdf) formData.append("syllabus_pdf", files.syllabusPdf);

    try {
      const updatedCourse = await updateCourse({ id: courseId, data: formData }).unwrap();
      setBasicInfo((prev) => prev ? {
        ...prev,
        telegramGroupLink: updatedCourse.telegram_group_link || prev.telegramGroupLink,
        telegramGroupChatId: updatedCourse.telegram_group_chat_id,
        telegramGroupTitle: updatedCourse.telegram_group_title || "",
        telegramGroupConnectCode: updatedCourse.telegram_group_connect_code || "",
        telegramGroupConnectedAt: updatedCourse.telegram_group_connected_at,
      } : prev);
    } catch (err) {
      setSaveError(`কোর্স সংরক্ষণ করা যায়নি: ${extractErrorMessage(err)}`);
      setIsSaving(false);
      return;
    }

    // Only what changed is sent: a subject, FAQ or material whose text or
    // place moved, new ones and removed ones. When a request fails half way,
    // the page keeps what did go through, so saving again never makes
    // anything twice or deletes something already gone.
    const nextSubjects: SubjectDraft[] = [];
    try {
      const subjectIds = new Set(subjects.filter((s) => isPersisted(s.id)).map((s) => s.id));
      for (const id of [...savedSubjectsRef.current.keys()].filter((id) => !subjectIds.has(id))) {
        await deleteCourseSubject(Number(id)).unwrap();
        savedSubjectsRef.current.delete(id);
      }
      for (let i = 0; i < subjects.length; i++) {
        const s = subjects[i];
        if (isPersisted(s.id)) {
          if (savedSubjectsRef.current.get(s.id) !== subjectKey(s, i)) {
            await updateCourseSubject({
              id: Number(s.id),
              data: { name: s.name, description: s.description, ordering: i },
            }).unwrap();
            savedSubjectsRef.current.set(s.id, subjectKey(s, i));
          }
          nextSubjects.push(s);
        } else {
          const created = await createCourseSubject({
            course: courseId,
            name: s.name,
            description: s.description,
            ordering: i,
          }).unwrap();
          savedSubjectsRef.current.set(String(created.id), subjectKey(s, i));
          nextSubjects.push({ id: String(created.id), name: s.name, description: s.description });
        }
      }
      setSubjects(nextSubjects);
    } catch (err) {
      setSubjects([...nextSubjects, ...subjects.slice(nextSubjects.length)]);
      setSaveError(`কোর্সের তথ্য সংরক্ষণ হয়েছে, কিন্তু বিষয়গুলো হয়নি: ${extractErrorMessage(err)}`);
      setIsSaving(false);
      return;
    }

    const nextFaqs: FaqDraft[] = [];
    try {
      const faqIds = new Set(faqs.filter((f) => isPersisted(f.id)).map((f) => f.id));
      for (const id of [...savedFaqsRef.current.keys()].filter((id) => !faqIds.has(id))) {
        await deleteFaq(Number(id)).unwrap();
        savedFaqsRef.current.delete(id);
      }
      for (let i = 0; i < faqs.length; i++) {
        const f = faqs[i];
        if (isPersisted(f.id)) {
          if (savedFaqsRef.current.get(f.id) !== faqKey(f, i)) {
            await updateFaq({ id: Number(f.id), data: { question: f.question, answer: f.answer, ordering: i } }).unwrap();
            savedFaqsRef.current.set(f.id, faqKey(f, i));
          }
          nextFaqs.push(f);
        } else {
          const created = await createFaq({
            question: f.question,
            answer: f.answer,
            category: "general",
            related_course: courseId,
            related_book: null,
            ordering: i,
            is_active: true,
          }).unwrap();
          savedFaqsRef.current.set(String(created.id), faqKey(f, i));
          nextFaqs.push({ id: String(created.id), question: f.question, answer: f.answer });
        }
      }
      setFaqs(nextFaqs);
    } catch (err) {
      setFaqs([...nextFaqs, ...faqs.slice(nextFaqs.length)]);
      setSaveError(`কোর্সের তথ্য সংরক্ষণ হয়েছে, কিন্তু FAQ হয়নি: ${extractErrorMessage(err)}`);
      setIsSaving(false);
      return;
    }

    const nextMaterials: MaterialDraft[] = [];
    const nextOriginalMaterials: OriginalMaterial[] = [];

    try {
      const originalMaterialById = new Map(originalMaterialsRef.current.map((m) => [String(m.id), m]));
      const currentMaterialIds = new Set(materials.filter((m) => isPersisted(m.id)).map((m) => Number(m.id)));

      for (const om of [...originalMaterialsRef.current]) {
        if (currentMaterialIds.has(om.id)) continue;
        await deleteCourseMaterial(om.id).unwrap();
        originalMaterialsRef.current = originalMaterialsRef.current.filter((m) => m.id !== om.id);
        if (om.kind === "mcq" && om.quizId != null) quizzesToDeleteRef.current.add(om.quizId);
      }
      // A removed material's quiz goes too; one that failed before is tried again.
      for (const quizId of [...quizzesToDeleteRef.current]) {
        await deleteExam(quizId).unwrap();
        quizzesToDeleteRef.current.delete(quizId);
      }

      for (let i = 0; i < materials.length; i++) {
        const item = materials[i];
        const originalItem = isPersisted(item.id) ? originalMaterialById.get(item.id) : undefined;
        const moved = originalItem != null && originalItem.ordering !== i;

        if (item.kind === "video") {
          const changed =
            !originalItem || moved || originalItem.title !== item.title || (originalItem.videoUrl || "") !== (item.videoUrl || "");
          let materialId: number;
          if (!changed && originalItem) {
            materialId = originalItem.id;
          } else if (originalItem) {
            const updated = await updateCourseMaterial({
              id: originalItem.id,
              data: { title: item.title, video_url: item.videoUrl || "", ordering: i },
            }).unwrap();
            materialId = updated.id;
          } else {
            const created = await createCourseMaterial({
              course: courseId,
              title: item.title,
              kind: "video",
              video_url: item.videoUrl || "",
              ordering: i,
            }).unwrap();
            materialId = created.id;
          }
          nextMaterials.push({ ...item, id: String(materialId) });
          nextOriginalMaterials.push({ id: materialId, kind: "video", title: item.title, ordering: i, videoUrl: item.videoUrl || "" });
        } else if (item.kind === "pdf") {
          const changed =
            !originalItem ||
            moved ||
            originalItem.title !== item.title ||
            item.file ||
            (item.driveLink || "") !== (originalItem.driveLink || "");

          let materialId: number;
          if (!changed && originalItem) {
            materialId = originalItem.id;
          } else if (item.file) {
            const materialForm = new FormData();
            materialForm.append("course", String(courseId));
            materialForm.append("title", item.title);
            materialForm.append("kind", "pdf");
            materialForm.append("ordering", String(i));
            materialForm.append("file", item.file);
            if (originalItem) {
              const updated = await updateCourseMaterial({ id: originalItem.id, data: materialForm }).unwrap();
              materialId = updated.id;
            } else {
              const created = await createCourseMaterial(materialForm).unwrap();
              materialId = created.id;
            }
          } else {
            const data = {
              course: courseId,
              title: item.title,
              kind: "pdf" as const,
              drive_link: item.driveLink || "",
              ordering: i,
            };
            if (originalItem) {
              const updated = await updateCourseMaterial({ id: originalItem.id, data }).unwrap();
              materialId = updated.id;
            } else {
              const created = await createCourseMaterial(data).unwrap();
              materialId = created.id;
            }
          }
          nextMaterials.push({ ...item, id: String(materialId), file: null });
          nextOriginalMaterials.push({ id: materialId, kind: "pdf", title: item.title, ordering: i, driveLink: item.driveLink || "" });
        } else {
          // A quiz picked from the list (quizId) is edited on the MCQ page;
          // only a quiz made here has its questions on this page.
          const madeHere = item.quizId == null;
          let examId: number;
          let newExam = false;
          if (item.quizId != null) {
            examId = item.quizId;
          } else if (originalItem?.quizId != null) {
            examId = originalItem.quizId;
            if (originalItem.title !== item.title) {
              await updateExam({ id: examId, data: { title: item.title } }).unwrap();
            }
          } else if (createdQuizExamsRef.current.has(item.id)) {
            examId = createdQuizExamsRef.current.get(item.id)!;
          } else {
            const createdExam = await createExam({
              course: courseId,
              title: item.title,
              duration_minutes: 30,
            }).unwrap();
            examId = createdExam.id;
            newExam = true;
            createdQuizExamsRef.current.set(item.id, examId);
          }

          let nextQuestions = item.questions ?? [];
          if (madeHere) {
            const outcome = await saveQuestionPaper({
              questions: nextQuestions.map(toPaperQuestion),
              saved: savedQuizPapersRef.current.get(examId) ?? new Map(),
              optionalEnabled: false,
              bySection: false,
              // A course quiz has no Optional sections; leave the field alone.
              send: (plan) =>
                saveExamQuestions({
                  examId,
                  questions: plan.questions.map((q) => {
                    const rest = { ...q };
                    delete rest.optional_subject;
                    return rest;
                  }),
                  delete: plan.delete,
                }).unwrap(),
              uploadImage: (q) =>
                updateQuestionImage({ id: Number(q.id), file: q.imageFile!, altText: q.imageAltText }).unwrap(),
            });
            savedQuizPapersRef.current.set(examId, outcome.saved);
            nextQuestions = outcome.questions.map(fromPaperQuestion);
            if (outcome.error) throw new Error(`"${item.title}" কুইজ: ${outcome.error}`);
            if ((newExam || outcome.changes > 0) && nextQuestions.length > 0) {
              await publishExam(examId).unwrap().catch(() => undefined);
            }
          }

          let materialId: number;
          if (originalItem) {
            materialId = originalItem.id;
            const quizChanged = originalItem.quizId !== examId;
            if (originalItem.title !== item.title || moved || quizChanged) {
              await updateCourseMaterial({
                id: materialId,
                data: { title: item.title, ordering: i, ...(quizChanged ? { quiz: examId } : {}) },
              }).unwrap();
            }
          } else {
            const createdMaterial = await createCourseMaterial({
              course: courseId,
              title: item.title,
              kind: "mcq",
              quiz: examId,
              ordering: i,
            }).unwrap();
            materialId = createdMaterial.id;
            createdQuizExamsRef.current.delete(item.id);
          }

          nextMaterials.push({ ...item, id: String(materialId), questions: nextQuestions });
          nextOriginalMaterials.push({ id: materialId, kind: "mcq", title: item.title, ordering: i, quizId: examId });
        }
      }
    } catch (err) {
      // Items before the failed one are saved; the rest stay as they were,
      // removed ones still waiting to be deleted included.
      const done = nextMaterials.length;
      const doneIds = new Set(materials.slice(0, done).map((item) => item.id));
      setMaterials([...nextMaterials, ...materials.slice(done)]);
      originalMaterialsRef.current = [
        ...nextOriginalMaterials,
        ...originalMaterialsRef.current.filter((m) => !doneIds.has(String(m.id))),
      ];
      setSaveError(`ম্যাটেরিয়াল সংরক্ষণ করা যায়নি: ${err instanceof Error ? err.message : extractErrorMessage(err)}`);
      setIsSaving(false);
      return;
    }

    setMaterials(nextMaterials);
    originalMaterialsRef.current = nextOriginalMaterials;

    setFiles(emptyFiles);
    setIsSaving(false);
    setSaveMessage("পরিবর্তন সংরক্ষণ করা হয়েছে।");
  };

  if (isLoading || !basicInfo) {
    return <PageLoader label="কোর্সের তথ্য লোড হচ্ছে..." />;
  }

  if (isCourseError || !course) {
    return (
      <ErrorState
        message="কোর্সটি খুঁজে পাওয়া যায়নি। API সার্ভার সংযোগ পরীক্ষা করুন।"
        error={isCourseError ? courseError : undefined}
      />
    );
  }

  return (
    <div className="flex flex-col gap-7">
      <WizardHeader
        step={step}
        title="কোর্স এডিট করুন"
        subtitle="কোর্সের সব তথ্য, ম্যাটেরিয়াল, সাবজেক্ট ও FAQ এডিট করুন"
        backHref={adminRoutes.course(courseId)}
        onStepChange={setStep}
      />

      <EditWizardFooter
        step={step}
        isSaving={isSaving}
        onPrev={() => setStep((s) => (s > 1 ? ((s - 1) as CourseWizardStep) : s))}
        onNext={() => setStep((s) => (s < 4 ? ((s + 1) as CourseWizardStep) : s))}
        onSave={handleSave}
        showSave={false}
      />

      {saveError && (
        <div id="course-save-error" role="alert" className="flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red-500" />
          <p className="text-sm text-red-500">{saveError}</p>
        </div>
      )}

      {saveMessage && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-500" />
          <p className="text-sm text-emerald-500">{saveMessage}</p>
        </div>
      )}

      {step === 1 && (
        <>
          {course.delivery_mode !== "offline" ? (
            <CourseMcqAttemptSettings
              courseId={course.id}
              defaultAttempts={course.default_mcq_attempts}
              key={course.id}
            />
          ) : null}
          <StepBasicInfo
            courseId={course.id}
            value={basicInfo}
            onChange={setBasicInfo}
            files={files}
            onFilesChange={setFiles}
            lockDeliveryMode={offlineOnly}
            existingFiles={{
              thumbnail: course.thumbnail,
              coverImage: course.cover_image,
              promoVideoThumbnail: course.promo_video_thumbnail,
              syllabusPdf: course.syllabus_pdf,
            }}
          />
        </>
      )}
      {step === 2 && <StepMaterials materials={materials} onChange={setMaterials} courseId={courseId} />}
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
          published={false}
        />
      )}

      <EditWizardFooter
        step={step}
        isSaving={isSaving}
        onPrev={() => setStep((s) => (s > 1 ? ((s - 1) as CourseWizardStep) : s))}
        onNext={() => setStep((s) => (s < 4 ? ((s + 1) as CourseWizardStep) : s))}
        onSave={handleSave}
      />
    </div>
  );
}

// The id is in the address (?id=), which only the browser knows: the page is
// served as one file for every id.
export default function Page() {
  return (
    <Suspense>
      <PageContent />
    </Suspense>
  );
}
