const container = document.getElementById("semesterContainer");

// Refresh icons
function refreshIcons() {
  lucide.createIcons();
}

// Create course
function addCourse(button) {
  const semester = button.closest(".semester");
  const courseContainer = semester.querySelector(".courseContainer");

  const course = document.createElement("div");

  course.className =
    "course grid grid-cols-12 gap-2.5 sm:gap-3 items-end bg-slate-50/50 sm:bg-transparent p-2.5 sm:p-0 rounded-xl border border-slate-100 sm:border-0";

  course.innerHTML = `
        <div class="col-span-12 sm:col-span-5">
          <label class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1.5">Course</label>
          <input type="text" placeholder="Course name"
            class="courseName w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition">
        </div>

        <div class="col-span-5 sm:col-span-3">
          <label class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1.5">Credit</label>
          <input type="number" min="0" step="0.5" placeholder="3"
            class="credit w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono font-medium text-slate-800 tabular-nums outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition">
        </div>

        <div class="col-span-5 sm:col-span-3">
          <label class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1.5">Grade Point</label>
          <input type="number" min="0" max="4" step="0.01" placeholder="4.00"
            class="grade w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono font-medium text-slate-800 tabular-nums outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition">
        </div>

        <div class="col-span-2 sm:col-span-1 flex justify-end sm:justify-center pb-1.5">
          <button onclick="removeCourse(this)" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer" title="Remove course">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
      `;

  courseContainer.appendChild(course);

  refreshIcons();
  calculateCGPA();
}

// Remove course
function removeCourse(button) {
  const course = button.closest(".course");
  const semester = button.closest(".semester");

  course.remove();
  calculateCGPA();
}

// Add semester
function addSemester() {
  const semesterNumber = container.querySelectorAll(".semester").length + 1;

  const semester = document.createElement("div");

  semester.className =
    "semester bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden";

  semester.innerHTML = `

        <div class="bg-slate-50/90 px-5 sm:px-6 py-4 border-b border-slate-200/80 flex justify-between items-center">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-lg bg-indigo-600/10 text-indigo-700 flex items-center justify-center font-mono font-bold text-xs">
              <i data-lucide="folder-open" class="w-4 h-4"></i>
            </div>
            <div>
              <h3 class="font-bold text-base sm:text-lg text-academic-950">Semester ${semesterNumber}</h3>
              <p class="text-xs text-slate-500">Enter your course results</p>
            </div>
          </div>

          <button onclick="removeSemester(this)"
            class="text-slate-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-lg transition cursor-pointer"
            title="Delete semester">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>

        <div class="p-5 sm:p-6">
          <div class="courseContainer space-y-3"></div>

          <div class="mt-4 pt-2">
            <button onclick="addCourse(this)"
              class="inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-800 bg-indigo-50/70 hover:bg-indigo-100/70 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer">
              <i data-lucide="plus-circle" class="w-4 h-4"></i>
              <span>Add Course</span>
            </button>
          </div>
        </div>

        <div class="bg-slate-50/90 border-t border-slate-200/80 px-5 sm:px-6 py-3.5 flex justify-between items-center">
          <div class="flex items-center gap-2.5">
            <span class="text-xs font-medium text-slate-500">Semester Credits:</span>
            <span class="font-mono font-bold text-sm text-academic-950 bg-white border border-slate-200 px-2.5 py-1 rounded-lg semesterCredits tabular-nums">0</span>
          </div>
          <div class="flex items-center gap-2.5">
            <span class="text-xs font-medium text-slate-500">Semester GPA:</span>
            <span class="font-mono text-lg sm:text-xl font-extrabold text-indigo-600 semesterGPA tabular-nums">0.00</span>
          </div>
        </div>
      `;

  container.appendChild(semester);

  refreshSemesterNumbers();
  refreshIcons();
  calculateCGPA();
}

// Remove semester
function removeSemester(button) {
  button.closest(".semester").remove();

  refreshSemesterNumbers();
  calculateCGPA();
}

// Update semester names
function refreshSemesterNumbers() {
  const semesters = container.querySelectorAll(".semester");

  semesters.forEach((semester, index) => {
    semester.querySelector("h3").textContent = `Semester ${index + 1}`;
  });
}

// Calculate GPA and CGPA
function calculateCGPA() {
  const semesters = container.querySelectorAll(".semester");

  let totalCredits = 0;
  let totalQualityPoints = 0;

  semesters.forEach((semester) => {
    const courses = semester.querySelectorAll(".course");

    let semesterCredits = 0;
    let semesterPoints = 0;

    courses.forEach((course) => {
      const creditInput = course.querySelector(".credit");
      const gradeInput = course.querySelector(".grade");

      const credit = Number(creditInput.value);
      const grade = Number(gradeInput.value);

      const valid =
        creditInput.value.trim() !== "" &&
        gradeInput.value.trim() !== "" &&
        Number.isFinite(credit) &&
        Number.isFinite(grade) &&
        credit > 0 &&
        grade >= 0 &&
        grade <= 4;

      creditInput.classList.toggle(
        "border-red-500",
        creditInput.value !== "" && (!Number.isFinite(credit) || credit <= 0),
      );

      gradeInput.classList.toggle(
        "border-red-500",
        gradeInput.value !== "" &&
          (!Number.isFinite(grade) || grade < 0 || grade > 4),
      );

      if (!valid) return;

      const qualityPoints = credit * grade;

      semesterCredits += credit;
      semesterPoints += qualityPoints;
    });

    const semesterGPA =
      semesterCredits > 0 ? semesterPoints / semesterCredits : 0;

    semester.querySelector(".semesterCredits").textContent =
      semesterCredits.toFixed(2);

    semester.querySelector(".semesterGPA").textContent = semesterGPA.toFixed(2);

    totalCredits += semesterCredits;
    totalQualityPoints += semesterPoints;
  });

  const cgpa = totalCredits > 0 ? totalQualityPoints / totalCredits : 0;

  document.getElementById("overallCGPA").textContent = cgpa.toFixed(2);

  document.getElementById("finalCGPA").textContent = cgpa.toFixed(2);

  document.getElementById("totalCredits").textContent = totalCredits.toFixed(2);

  document.getElementById("totalSemesters").textContent = semesters.length;

  document.getElementById("qualityPoints").textContent =
    totalQualityPoints.toFixed(2);
}

// Automatically calculate when inputs change
container.addEventListener("input", function (event) {
  if (event.target.matches("input")) {
    calculateCGPA();
  }
});

// Reset calculator
function resetCalculator() {
  if (!confirm("Are you sure you want to reset all results?")) {
    return;
  }

  container.innerHTML = "";

  addSemester();
  calculateCGPA();
}

// Initial calculation
calculateCGPA();
refreshIcons();
