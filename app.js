/* Student Management System - plain JavaScript, data kept in localStorage */
const STORAGE_KEY = "sms_students_v1";

/* ---------- data layer ---------- */
function loadStudents() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore corrupt data */ }
  const sample = [
    { roll: "CS101", name: "Asha Raman", age: 19, course: "Computer Science", email: "asha@example.com", marks: 92 },
    { roll: "CS102", name: "Ravi Kumar", age: 20, course: "Computer Science", email: "ravi@example.com", marks: 78 },
    { roll: "EC201", name: "Meena Iyer", age: 21, course: "Electronics", email: "meena@example.com", marks: 85 },
    { roll: "ME301", name: "Karthik S", age: 22, course: "Mechanical", email: "", marks: 64 },
    { roll: "ME302", name: "Divya Nair", age: 20, course: "Mechanical", email: "divya@example.com", marks: 45 },
  ];
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sample)); } catch (e) {}
  return sample;
}
function saveStudents() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(students)); } catch (e) {}
}

let students = loadStudents();
let editingRoll = null;

/* ---------- helpers ---------- */
const $ = (id) => document.getElementById(id);
const GRADES = ["A+", "A", "B", "C", "D", "F"];

function gradeOf(m) {
  if (m >= 90) return "A+";
  if (m >= 80) return "A";
  if (m >= 70) return "B";
  if (m >= 60) return "C";
  if (m >= 50) return "D";
  return "F";
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2200);
}

/* ---------- navigation ---------- */
function showView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.add("hidden"));
  $("view-" + name).classList.remove("hidden");
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
  render();
}
document.querySelectorAll(".nav-btn").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));

/* ---------- rendering ---------- */
function render() {
  renderDashboard();
  renderCourseFilter();
  renderTable();
}

function renderDashboard() {
  const n = students.length;
  const total = students.reduce((s, x) => s + x.marks, 0);
  $("statTotal").textContent = n;
  $("statAvg").textContent = n ? (total / n).toFixed(1) : "0";
  $("statMax").textContent = n ? Math.max(...students.map((s) => s.marks)) : "0";
  $("statPass").textContent = n ? Math.round((students.filter((s) => s.marks >= 50).length / n) * 100) + "%" : "0%";

  const counts = Object.fromEntries(GRADES.map((g) => [g, 0]));
  students.forEach((s) => counts[gradeOf(s.marks)]++);
  const max = Math.max(1, ...Object.values(counts));
  $("gradeChart").innerHTML = GRADES.map((g) => `
    <div class="bar-wrap">
      <div class="bar-col">
        <span class="bar-count">${counts[g]}</span>
        <div class="bar" style="height:${(counts[g] / max) * 80}%"></div>
      </div>
      <div class="bar-label">${g}</div>
    </div>`).join("");

  const top = [...students].sort((a, b) => b.marks - a.marks).slice(0, 5);
  $("topList").innerHTML = top.length
    ? top.map((s) => `<li>${escapeHtml(s.name)}<span>${s.marks}</span></li>`).join("")
    : "<li>No students yet</li>";
}

function renderCourseFilter() {
  const select = $("courseFilter");
  const current = select.value;
  const courses = [...new Set(students.map((s) => s.course))].sort();
  select.innerHTML = '<option value="">All courses</option>' +
    courses.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  select.value = courses.includes(current) ? current : "";
}

function getVisibleStudents() {
  const q = $("searchInput").value.trim().toLowerCase();
  const course = $("courseFilter").value;
  const sort = $("sortSelect").value;
  let list = students.filter((s) =>
    (!course || s.course === course) &&
    (!q || [s.roll, s.name, s.course].some((f) => f.toLowerCase().includes(q))));
  list.sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "marks") return b.marks - a.marks;
    return a.roll.localeCompare(b.roll);
  });
  return list;
}

function renderTable() {
  const list = getVisibleStudents();
  $("emptyMsg").classList.toggle("hidden", list.length > 0);
  $("studentRows").innerHTML = list.map((s) => `
    <tr>
      <td>${escapeHtml(s.roll)}</td>
      <td>${escapeHtml(s.name)}</td>
      <td>${s.age}</td>
      <td>${escapeHtml(s.course)}</td>
      <td>${escapeHtml(s.email || "-")}</td>
      <td>${s.marks}</td>
      <td><span class="grade ${gradeOf(s.marks) === "F" ? "F" : ""}">${gradeOf(s.marks)}</span></td>
      <td class="actions">
        <button class="btn small" data-edit="${escapeHtml(s.roll)}">Edit</button>
        <button class="btn small danger" data-delete="${escapeHtml(s.roll)}">Delete</button>
      </td>
    </tr>`).join("");
}

["searchInput", "courseFilter", "sortSelect"].forEach((id) =>
  $(id).addEventListener("input", renderTable));

$("studentRows").addEventListener("click", (e) => {
  const edit = e.target.dataset.edit;
  const del = e.target.dataset.delete;
  if (edit) openDialog(edit);
  if (del) deleteStudent(del);
});

/* ---------- add / edit dialog ---------- */
const dialog = $("studentDialog");

function openDialog(roll = null) {
  editingRoll = roll;
  $("formError").textContent = "";
  $("studentForm").reset();
  $("dialogTitle").textContent = roll ? "Edit student" : "Add student";
  $("fRoll").disabled = !!roll;
  if (roll) {
    const s = students.find((x) => x.roll === roll);
    $("fRoll").value = s.roll; $("fName").value = s.name; $("fAge").value = s.age;
    $("fCourse").value = s.course; $("fEmail").value = s.email; $("fMarks").value = s.marks;
  }
  dialog.showModal();
  (roll ? $("fName") : $("fRoll")).focus();
}

$("addBtn").addEventListener("click", () => openDialog());
$("dashAddBtn").addEventListener("click", () => { showView("students"); openDialog(); });
$("cancelBtn").addEventListener("click", () => dialog.close());

$("studentForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const roll = $("fRoll").value.trim().toUpperCase();
  const name = $("fName").value.trim();
  const age = Number($("fAge").value);
  const course = $("fCourse").value.trim();
  const email = $("fEmail").value.trim();
  const marks = Number($("fMarks").value);
  const fail = (msg) => { $("formError").textContent = msg; };

  if (!editingRoll && !roll) return fail("Roll no is required.");
  if (!name || !course) return fail("Name and course are required.");
  if (!Number.isInteger(age) || age < 5 || age > 100) return fail("Age must be a whole number from 5 to 100.");
  if ($("fMarks").value === "" || marks < 0 || marks > 100) return fail("Marks must be between 0 and 100.");
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email address or leave it blank.");

  if (editingRoll) {
    const i = students.findIndex((s) => s.roll === editingRoll);
    students[i] = { roll: editingRoll, name, age, course, email, marks };
    toast("Student updated");
  } else {
    if (students.some((s) => s.roll === roll)) return fail("That roll number already exists.");
    students.push({ roll, name, age, course, email, marks });
    toast("Student added");
  }
  saveStudents();
  dialog.close();
  render();
});

/* ---------- delete / export ---------- */
function deleteStudent(roll) {
  const s = students.find((x) => x.roll === roll);
  if (!s || !confirm(`Delete ${s.name} (${s.roll})? This cannot be undone.`)) return;
  students = students.filter((x) => x.roll !== roll);
  saveStudents();
  render();
  toast("Student deleted");
}

$("exportBtn").addEventListener("click", () => {
  if (!students.length) return toast("Nothing to export");
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [["Roll No", "Name", "Age", "Course", "Email", "Marks", "Grade"]]
    .concat(students.map((s) => [s.roll, s.name, s.age, s.course, s.email, s.marks, gradeOf(s.marks)]));
  const csv = rows.map((r) => r.map(q).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "students.csv";
  a.click();
  URL.revokeObjectURL(a.href);
  toast("CSV downloaded");
});

render();
