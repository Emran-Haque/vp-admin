"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, Users, type LucideIcon } from "lucide-react";
import { useGetCourseQuery } from "@/redux/api/coursesApi";
import { useGetCourseSubjectsQuery } from "@/redux/api/courseSubjectsApi";
import CourseDetailsHeader from "./includes/course-details-header";
import CourseSubjectOverview from "./includes/course-subject-overview";
import CourseEnrolledStudents from "./includes/course-enrolled-students";
import CourseMcqAttemptSettings from "./includes/course-mcq-attempt-settings";
import ErrorState from "@/components/error-state";
import { PageLoader } from "@/components/loaders";

type CourseManagementTab = "subjects" | "students";

const managementTabs: {
  key: CourseManagementTab;
  label: string;
  icon: LucideIcon;
}[] = [
  { key: "subjects", label: "বিষয় ও কন্টেন্ট", icon: BookOpen },
  { key: "students", label: "ভর্তি শিক্ষার্থী", icon: Users },
];

function PageContent() {
  const searchParams = useSearchParams();
  const courseId = Number(searchParams.get("id"));
  // "?assignment=<id>" (from a submission notification) opens its submissions.
  const assignmentParam = Number(searchParams.get("assignment"));
  const linkedAssignmentId =
    Number.isInteger(assignmentParam) && assignmentParam > 0 ? assignmentParam : null;
  const [activeTab, setActiveTab] = useState<CourseManagementTab>(
    searchParams.get("tab") === "students" ? "students" : "subjects"
  );

  const { data: course, isLoading, isError, error } = useGetCourseQuery(courseId, { skip: !courseId });
  const { data: subjectsData, isLoading: subjectsLoading } = useGetCourseSubjectsQuery(
    { course: courseId },
    { skip: !courseId },
  );

  if (isLoading || subjectsLoading) {
    return <PageLoader label="কোর্সের তথ্য লোড হচ্ছে..." />;
  }

  if (isError || !course) {
    return (
      <ErrorState
        message="কোর্সটি খুঁজে পাওয়া যায়নি। API সার্ভার সংযোগ পরীক্ষা করুন।"
        error={isError ? error : undefined}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <CourseDetailsHeader course={course} subjectCount={subjectsData?.results.length ?? 0} />

      <CourseMcqAttemptSettings
        courseId={course.id}
        defaultAttempts={course.default_mcq_attempts}
        key={course.id}
      />

      <div className="flex flex-wrap gap-2">
        {managementTabs.map(({ icon: Icon, key, label }) => {
          const active = activeTab === key;
          return (
            <button
              className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors duration-200 ${
                active
                  ? "border-blue-500 bg-blue-500/10 text-blue-50"
                  : "border-slate-800 bg-slate-900 text-slate-400 hover:text-blue-50"
              }`}
              key={key}
              onClick={() => setActiveTab(key)}
              type="button"
            >
              <Icon size={16} />
              {label}
            </button>
          );
        })}
      </div>

      {activeTab === "subjects" ? (
        <CourseSubjectOverview
          courseId={course.id}
          // Keyed so a second notification link to another assignment re-opens.
          key={linkedAssignmentId ?? "none"}
          linkedAssignmentId={linkedAssignmentId}
        />
      ) : (
        <CourseEnrolledStudents
          courseId={course.id}
          courseTitle={course.title}
          verificationRequired={course.verification_required}
        />
      )}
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
