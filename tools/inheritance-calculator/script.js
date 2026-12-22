"use strict";

/* =========================================================
   MUSLIM INHERITANCE CALCULATOR
   Sunni-Hanafi Educational Calculator

   Important:
   - This is an educational calculation engine.
   - Complex grandfather/sibling and remote agnatic cases
     require individual legal verification.
========================================================= */

const $ = (id) => document.getElementById(id);

const heirFields = [
  "husband",
  "wives",
  "sons",
  "daughters",
  "grandsons",
  "granddaughters",
  "father",
  "mother",
  "grandfather",
  "grandmother",
  "maternalGrandmother",
  "fullBrothers",
  "fullSisters",
  "consBrothers",
  "consSisters",
  "uterineBrothers",
  "uterineSisters",
  "fullNephews",
  "consNephews",
  "paternalUncles",
  "cousins",
];

const labels = {
  husband: "স্বামী",
  wives: "স্ত্রী",
  sons: "পুত্র",
  daughters: "কন্যা",
  grandsons: "পুত্রের পুত্র",
  granddaughters: "পুত্রের কন্যা",
  father: "পিতা",
  mother: "মাতা",
  grandfather: "দাদা",
  grandmother: "দাদি",
  maternalGrandmother: "নানি",
  fullBrothers: "সহোদর ভাই",
  fullSisters: "সহোদর বোন",
  consBrothers: "বৈমাত্রেয় ভাই",
  consSisters: "বৈমাত্রেয় বোন",
  uterineBrothers: "বৈপিত্রেয় ভাই",
  uterineSisters: "বৈপিত্রেয় বোন",
  fullNephews: "সহোদর ভাইয়ের পুত্র",
  consNephews: "বৈমাত্রেয় ভাইয়ের পুত্র",
  paternalUncles: "চাচা",
  cousins: "চাচাতো ভাই",
};

const chartColors = [
  "#2563eb",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#db2777",
  "#0891b2",
  "#65a30d",
  "#ea580c",
  "#4f46e5",
  "#0d9488",
  "#9333ea",
  "#be123c",
  "#0369a1",
  "#4d7c0f",
  "#c2410c",
];

let lastCalculation = null;

const EPSILON = 0.0000001;

/* =========================================================
   FORMATTERS
========================================================= */

function money(value) {
  return new Intl.NumberFormat("bn-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function bn(value, digits = 2) {
  return new Intl.NumberFormat("bn-BD", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(value) || 0);
}

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

function getNumber(id) {
  const element = $(id);
  if (!element) return 0;

  const value = Number(element.value);
  return Number.isFinite(value) ? value : 0;
}

function formatShare(share) {
  const known = [
    [1, 1, "১/১"],
    [1, 2, "১/২"],
    [1, 3, "১/৩"],
    [2, 3, "২/৩"],
    [1, 4, "১/৪"],
    [1, 6, "১/৬"],
    [1, 8, "১/৮"],
    [1, 12, "১/১২"],
    [1, 24, "১/২৪"],
    [1, 16, "১/১৬"],
    [1, 9, "১/৯"],
    [1, 18, "১/১৮"],
    [1, 36, "১/৩৬"],
  ];

  for (const [n, d, text] of known) {
    if (Math.abs(share - n / d) < 0.000001) {
      return text;
    }
  }

  return `${bn(share * 100)}%`;
}

/* =========================================================
   SPOUSE INPUT CONTROL
========================================================= */

function updateSpouseInput() {
  const gender = $("gender");
  const husbandInput = $("husband");
  const wivesInput = $("wives");

  if (!gender || !husbandInput || !wivesInput) return;

  if (gender.value === "male") {
    husbandInput.value = "0";
    husbandInput.disabled = true;
    husbandInput.classList.add("opacity-50", "cursor-not-allowed");

    wivesInput.disabled = false;
    wivesInput.classList.remove("opacity-50", "cursor-not-allowed");
  } else {
    wivesInput.value = "0";
    wivesInput.disabled = true;
    wivesInput.classList.add("opacity-50", "cursor-not-allowed");

    husbandInput.disabled = false;
    husbandInput.classList.remove("opacity-50", "cursor-not-allowed");
  }
}

/* =========================================================
   VALIDATION
========================================================= */

function showError(message) {
  const oldError = $("calculatorError");
  if (oldError) oldError.remove();

  const error = document.createElement("div");

  error.id = "calculatorError";
  error.className =
    "mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm";

  error.innerHTML = `
    <div class="flex items-start gap-2">
      <span class="font-bold">⚠</span>
      <p>${escapeHTML(message)}</p>
    </div>
  `;

  const button = $("calculateBtn");
  const form = button?.closest(".space-y-6");

  if (form) {
    form.insertBefore(error, form.firstChild);
  } else if (button?.parentElement) {
    button.parentElement.insertBefore(error, button);
  }

  error.scrollIntoView({
    behavior: "smooth",
    block: "center",
  });
}

function clearError() {
  $("calculatorError")?.remove();
}

function validateInputs() {
  for (const id of heirFields) {
    const element = $(id);
    if (!element) continue;

    const value = Number(element.value);

    if (!Number.isFinite(value) || value < 0) {
      return `${labels[id]}-এর সংখ্যা সঠিকভাবে লিখুন।`;
    }

    if (!Number.isInteger(value)) {
      return `${labels[id]}-এর সংখ্যা পূর্ণসংখ্যা হতে হবে।`;
    }
  }

  if ($("gender")?.value === "male" && getNumber("husband") > 0) {
    return "মৃত ব্যক্তি পুরুষ হলে স্বামীর সংখ্যা দেওয়া যাবে না।";
  }

  if ($("gender")?.value === "female" && getNumber("wives") > 0) {
    return "মৃত ব্যক্তি নারী হলে স্ত্রীর সংখ্যা দেওয়া যাবে না।";
  }

  if (getNumber("husband") > 1) {
    return "একজন মৃত ব্যক্তির একাধিক স্বামী থাকতে পারে না।";
  }

  if (getNumber("wives") > 4) {
    return "স্ত্রীর সংখ্যা সর্বোচ্চ ৪ হতে পারে।";
  }

  for (const id of [
    "father",
    "mother",
    "grandfather",
    "grandmother",
    "maternalGrandmother",
  ]) {
    if (getNumber(id) > 1) {
      return `${labels[id]}-এর সংখ্যা সর্বোচ্চ ১ হতে পারে।`;
    }
  }

  for (const id of ["estate", "landArea", "funeral", "debts", "will"]) {
    const element = $(id);
    if (!element) continue;

    const value = Number(element.value);

    if (!Number.isFinite(value) || value < 0) {
      return `${id} এর পরিমাণ শূন্য বা তার বেশি হতে হবে।`;
    }
  }

  const estate = getNumber("estate");
  const funeral = getNumber("funeral");
  const debts = getNumber("debts");
  const will = getNumber("will");

  if (funeral + debts > estate) {
    return "দাফন-কাফনের খরচ ও ঋণের পরিমাণ মোট নগদ সম্পত্তির চেয়ে বেশি।";
  }

  if (will > estate - funeral - debts) {
    return "ওসিয়তের পরিমাণ দায়-দেনা বাদ দেওয়ার পর অবশিষ্ট নগদ সম্পত্তির চেয়ে বেশি।";
  }

  return null;
}

/* =========================================================
   SHARE MANAGEMENT
========================================================= */

function addRow(rows, id, share, method, description = "") {
  if (!Number.isFinite(share) || share <= EPSILON) return;

  const existing = rows.find((row) => row.id === id);

  if (existing) {
    existing.share += share;
    existing.method = method || existing.method;

    if (description) {
      existing.description = description;
    }
  } else {
    rows.push({
      id,
      label: labels[id] || id,
      share,
      method,
      description,
    });
  }
}

function createIndividualRows(rows) {
  const individuals = [];

  rows.forEach((row) => {
    const count = getNumber(row.id);
    if (count <= 0) return;

    const individualShare = row.share / count;

    for (let i = 1; i <= count; i++) {
      individuals.push({
        id: row.id,
        label: count > 1 ? `${row.label} ${bn(i, 0)}` : row.label,
        share: individualShare,
        method: row.method,
        description: row.description,
      });
    }
  });

  return individuals;
}

/* =========================================================
   RESIDUARY GROUP HELPERS
========================================================= */

function distributeResiduary(rows, groups, remaining) {
  const totalWeight = groups.reduce(
    (sum, group) => sum + group.count * group.weight,
    0,
  );

  if (totalWeight <= 0 || remaining <= EPSILON) {
    return false;
  }

  groups.forEach((group) => {
    const groupShare = remaining * ((group.count * group.weight) / totalWeight);

    addRow(rows, group.id, groupShare, "আসাবা", "অবশিষ্ট সম্পত্তি");
  });

  return true;
}

/* =========================================================
   MAIN CALCULATION
========================================================= */

function calculateInheritance() {
  clearError();

  const validationError = validateInputs();

  if (validationError) {
    showError(validationError);
    return;
  }

  const gender = $("gender").value;

  const deceasedName = $("deceasedName")?.value.trim() || "নাম উল্লেখ করা হয়নি";

  const estate = getNumber("estate");
  const landArea = getNumber("landArea");
  const funeral = getNumber("funeral");
  const debts = getNumber("debts");
  const will = getNumber("will");

  const netEstate = estate - funeral - debts - will;

  const count = {};
  heirFields.forEach((id) => {
    count[id] = getNumber(id);
  });

  const {
    sons,
    daughters,
    grandsons,
    granddaughters,
    father,
    mother,
    grandfather,
    grandmother,
    maternalGrandmother,
    fullBrothers,
    fullSisters,
    consBrothers,
    consSisters,
    uterineBrothers,
    uterineSisters,
    fullNephews,
    consNephews,
    paternalUncles,
    cousins,
  } = count;

  const husband = gender === "female" ? count.husband : 0;
  const wives = gender === "male" ? count.wives : 0;

  const hasMaleDescendant = sons > 0 || grandsons > 0;

  const hasFemaleDescendant = daughters > 0 || granddaughters > 0;

  const hasDescendant = hasMaleDescendant || hasFemaleDescendant;

  const siblingCount =
    fullBrothers +
    fullSisters +
    consBrothers +
    consSisters +
    uterineBrothers +
    uterineSisters;

  const rows = [];
  const excluded = [];
  const details = [];

  let awlApplied = false;
  let raddApplied = false;
  let residuaryApplied = false;

  /* -------------------------------------------------------
     1. SPOUSE
  ------------------------------------------------------- */

  if (husband > 0) {
    addRow(rows, "husband", hasDescendant ? 1 / 4 : 1 / 2, "নির্ধারিত অংশ");
  }

  if (wives > 0) {
    addRow(rows, "wives", hasDescendant ? 1 / 8 : 1 / 4, "নির্ধারিত অংশ");
  }

  /* -------------------------------------------------------
     2. MOTHER
  ------------------------------------------------------- */

  if (mother > 0) {
    let motherShare;

    if (hasDescendant || siblingCount >= 2) {
      motherShare = 1 / 6;
    } else {
      motherShare = 1 / 3;

      // Umariyyatayn:
      // Spouse + father + mother
      if (father > 0 && !hasDescendant && (husband > 0 || wives > 0)) {
        const spouseShare = husband > 0 ? 1 / 2 : 1 / 4;

        motherShare = (1 - spouseShare) / 3;
      }
    }

    addRow(rows, "mother", motherShare, "নির্ধারিত অংশ");
  }

  /* -------------------------------------------------------
     3. FATHER
  ------------------------------------------------------- */

  if (father > 0 && hasMaleDescendant) {
    addRow(rows, "father", 1 / 6, "নির্ধারিত অংশ");
  } else if (father > 0 && hasFemaleDescendant) {
    addRow(rows, "father", 1 / 6, "নির্ধারিত অংশ ও অবশিষ্টভোগী");
  }

  /* -------------------------------------------------------
     4. GRANDFATHER
  ------------------------------------------------------- */

  if (father > 0 && grandfather > 0) {
    excluded.push("পিতা জীবিত থাকায় দাদা বঞ্চিত হয়েছেন।");
  }

  if (father === 0 && grandfather > 0 && hasMaleDescendant) {
    addRow(rows, "grandfather", 1 / 6, "নির্ধারিত অংশ");
  } else if (father === 0 && grandfather > 0 && hasFemaleDescendant) {
    addRow(rows, "grandfather", 1 / 6, "নির্ধারিত অংশ ও অবশিষ্টভোগী");
  }

  /* -------------------------------------------------------
     5. GRANDMOTHERS
  ------------------------------------------------------- */

  const eligibleGrandmothers = [];

  if (mother === 0) {
    if (grandmother > 0 && father === 0) {
      eligibleGrandmothers.push("grandmother");
    }

    if (maternalGrandmother > 0) {
      eligibleGrandmothers.push("maternalGrandmother");
    }
  } else {
    if (grandmother > 0) {
      excluded.push("মাতা জীবিত থাকায় দাদি বঞ্চিত হয়েছেন।");
    }

    if (maternalGrandmother > 0) {
      excluded.push("মাতা জীবিত থাকায় নানি বঞ্চিত হয়েছেন।");
    }
  }

  if (father > 0 && grandmother > 0) {
    excluded.push("পিতা জীবিত থাকায় পিতৃ-সম্পর্কীয় দাদি বঞ্চিত হয়েছেন।");
  }

  if (eligibleGrandmothers.length > 0) {
    const grandmotherShare = 1 / 6;
    const individualGrandmotherShare =
      grandmotherShare / eligibleGrandmothers.length;

    eligibleGrandmothers.forEach((id) => {
      addRow(rows, id, individualGrandmotherShare, "নির্ধারিত অংশ");
    });
  }

  /* -------------------------------------------------------
     6. DESCENDANTS
  ------------------------------------------------------- */

  if (sons > 0) {
    addRow(rows, "sons", 0, "আসাবা");

    if (daughters > 0) {
      addRow(rows, "daughters", 0, "আসাবা");
    }

    if (grandsons > 0) {
      excluded.push("পুত্র জীবিত থাকায় পুত্রের পুত্র বঞ্চিত হয়েছেন।");
    }

    if (granddaughters > 0) {
      excluded.push("পুত্র জীবিত থাকায় পুত্রের কন্যা বঞ্চিত হয়েছেন।");
    }
  } else if (grandsons > 0) {
    addRow(rows, "grandsons", 0, "আসাবা");

    if (granddaughters > 0) {
      addRow(rows, "granddaughters", 0, "আসাবা");
    }
  } else {
    // Daughters
    if (daughters === 1) {
      addRow(rows, "daughters", 1 / 2, "নির্ধারিত অংশ");
    } else if (daughters >= 2) {
      addRow(rows, "daughters", 2 / 3, "নির্ধারিত অংশ");
    }

    // Son's daughters
    if (granddaughters > 0) {
      if (daughters === 0) {
        addRow(
          rows,
          "granddaughters",
          granddaughters === 1 ? 1 / 2 : 2 / 3,
          "নির্ধারিত অংশ",
        );
      } else if (daughters === 1) {
        addRow(rows, "granddaughters", 1 / 6, "নির্ধারিত অংশ");
      } else {
        excluded.push(
          "দুই বা ততোধিক কন্যা থাকায় এবং পুত্রের পুত্র না থাকায় পুত্রের কন্যা বঞ্চিত হয়েছেন।",
        );
      }
    }
  }

  /* -------------------------------------------------------
     7. UTERINE SIBLINGS
     Same mother, different fathers
  ------------------------------------------------------- */

  const uterineCount = uterineBrothers + uterineSisters;

  const uterineBlocked = hasDescendant || father > 0 || grandfather > 0;

  if (uterineCount > 0) {
    if (uterineBlocked) {
      excluded.push(
        "সন্তান, পুত্রের সন্তান, পিতা অথবা দাদার কারণে বৈপিত্রেয় ভাই-বোন বঞ্চিত হয়েছেন।",
      );
    } else {
      const totalUterineShare = uterineCount === 1 ? 1 / 6 : 1 / 3;

      // Uterine siblings share equally regardless of sex.
      if (uterineBrothers > 0) {
        addRow(
          rows,
          "uterineBrothers",
          totalUterineShare * (uterineBrothers / uterineCount),
          "নির্ধারিত অংশ",
        );
      }

      if (uterineSisters > 0) {
        addRow(
          rows,
          "uterineSisters",
          totalUterineShare * (uterineSisters / uterineCount),
          "নির্ধারিত অংশ",
        );
      }
    }
  }

  /* -------------------------------------------------------
     8. FULL AND CONSANGUINE SIBLINGS
  ------------------------------------------------------- */

  const siblingsBlocked = hasDescendant || father > 0 || grandfather > 0;

  if (siblingsBlocked) {
    if (fullBrothers + fullSisters + consBrothers + consSisters > 0) {
      excluded.push(
        "সন্তান, পুত্রের সন্তান, পিতা অথবা দাদার কারণে সহোদর ও বৈমাত্রেয় ভাই-বোন বঞ্চিত হয়েছেন।",
      );
    }
  }

  /* -------------------------------------------------------
     9. FULL SISTERS FIXED SHARES
  ------------------------------------------------------- */

  if (!siblingsBlocked) {
    if (fullBrothers > 0) {
      addRow(rows, "fullBrothers", 0, "আসাবা");

      if (fullSisters > 0) {
        addRow(rows, "fullSisters", 0, "আসাবা");
      }
    } else if (fullSisters > 0 && !hasFemaleDescendant) {
      addRow(
        rows,
        "fullSisters",
        fullSisters === 1 ? 1 / 2 : 2 / 3,
        "নির্ধারিত অংশ",
      );
    } else if (fullSisters > 0 && hasFemaleDescendant) {
      addRow(rows, "fullSisters", 0, "আসাবা মা'আল গাইর");
    }

    /* -----------------------------------------------------
       10. CONSANGUINE SIBLINGS
    ----------------------------------------------------- */

    if (fullBrothers > 0) {
      if (consBrothers + consSisters > 0) {
        excluded.push("সহোদর ভাই জীবিত থাকায় বৈমাত্রেয় ভাই-বোন বঞ্চিত হয়েছেন।");
      }
    } else if (fullSisters > 0 && !hasFemaleDescendant) {
      if (consBrothers + consSisters > 0) {
        excluded.push(
          "সহোদর বোনের উপস্থিতিতে বৈমাত্রেয় ভাই-বোনের অংশ নির্ধারণের জন্য বিশেষ নিয়ম প্রযোজ্য।",
        );
      }
    } else if (consBrothers > 0) {
      addRow(rows, "consBrothers", 0, "আসাবা");

      if (consSisters > 0) {
        addRow(rows, "consSisters", 0, "আসাবা");
      }
    } else if (consSisters > 0 && !hasFemaleDescendant) {
      addRow(
        rows,
        "consSisters",
        consSisters === 1 ? 1 / 2 : 2 / 3,
        "নির্ধারিত অংশ",
      );
    } else if (consSisters > 0 && hasFemaleDescendant) {
      addRow(rows, "consSisters", 0, "আসাবা মা'আল গাইর");
    }
  }

  /* -------------------------------------------------------
     11. FIXED SHARES TOTAL
  ------------------------------------------------------- */

  let fixedTotal = rows.reduce((sum, row) => sum + row.share, 0);

  /* -------------------------------------------------------
     12. AWL
     When fixed shares exceed the estate.
  ------------------------------------------------------- */

  if (fixedTotal > 1 + EPSILON) {
    awlApplied = true;

    rows.forEach((row) => {
      row.share /= fixedTotal;
      row.method = row.method.includes("আসাবা")
        ? row.method
        : "আউল-পরবর্তী নির্ধারিত অংশ";
    });

    fixedTotal = 1;
  }

  /* -------------------------------------------------------
     13. ASABA PRIORITY
     Only the highest eligible residuary class receives
     the remaining estate.

     Class 1: Descendants
     Class 2: Father / Grandfather
     Class 3: Brothers / Sisters
     Class 4: Nephews / Uncles / Cousins
  ------------------------------------------------------- */

  let currentTotal = rows.reduce((sum, row) => sum + row.share, 0);

  let remaining = Math.max(0, 1 - currentTotal);

  const hasAsabaAlready = rows.some(
    (row) => row.method.includes("আসাবা") && row.share === 0,
  );

  let residuaryGroups = [];

  // Class 1: Sons and daughters
  if (sons > 0) {
    residuaryGroups = [
      { id: "sons", count: sons, weight: 2 },
      ...(daughters > 0
        ? [{ id: "daughters", count: daughters, weight: 1 }]
        : []),
    ];
  } else if (grandsons > 0) {
    residuaryGroups = [
      { id: "grandsons", count: grandsons, weight: 2 },
      ...(granddaughters > 0
        ? [{ id: "granddaughters", count: granddaughters, weight: 1 }]
        : []),
    ];
  } else {
    // Class 2: Father or grandfather
    if (father > 0 && !hasMaleDescendant) {
      residuaryGroups = [{ id: "father", count: 1, weight: 1 }];
    } else if (father === 0 && grandfather > 0 && !hasMaleDescendant) {
      residuaryGroups = [{ id: "grandfather", count: 1, weight: 1 }];
    }

    // Class 3: Siblings
    else if (father === 0 && grandfather === 0 && !siblingsBlocked) {
      if (fullBrothers > 0) {
        residuaryGroups = [
          { id: "fullBrothers", count: fullBrothers, weight: 2 },
          ...(fullSisters > 0
            ? [{ id: "fullSisters", count: fullSisters, weight: 1 }]
            : []),
        ];
      } else if (fullSisters > 0 && hasFemaleDescendant) {
        residuaryGroups = [
          { id: "fullSisters", count: fullSisters, weight: 1 },
        ];
      } else if (consBrothers > 0) {
        residuaryGroups = [
          { id: "consBrothers", count: consBrothers, weight: 2 },
          ...(consSisters > 0
            ? [{ id: "consSisters", count: consSisters, weight: 1 }]
            : []),
        ];
      } else if (consSisters > 0 && hasFemaleDescendant) {
        residuaryGroups = [
          { id: "consSisters", count: consSisters, weight: 1 },
        ];
      }
    }

    // Class 4: Remote agnatic heirs
    else if (father === 0 && grandfather === 0 && !siblingsBlocked) {
      if (fullNephews > 0) {
        residuaryGroups = [
          { id: "fullNephews", count: fullNephews, weight: 1 },
        ];
      } else if (consNephews > 0) {
        residuaryGroups = [
          { id: "consNephews", count: consNephews, weight: 1 },
        ];
      } else if (paternalUncles > 0) {
        residuaryGroups = [
          { id: "paternalUncles", count: paternalUncles, weight: 1 },
        ];
      } else if (cousins > 0) {
        residuaryGroups = [{ id: "cousins", count: cousins, weight: 1 }];
      }
    }
  }

  if (remaining > EPSILON && residuaryGroups.length > 0) {
    distributeResiduary(rows, residuaryGroups, remaining);
    residuaryApplied = true;
  }

  /* -------------------------------------------------------
     14. RADD
     Return surplus to eligible fixed-share heirs.
     Husband and wives are excluded.
  ------------------------------------------------------- */

  currentTotal = rows.reduce((sum, row) => sum + row.share, 0);

  remaining = Math.max(0, 1 - currentTotal);

  if (remaining > EPSILON && residuaryGroups.length === 0 && !awlApplied) {
    const eligibleRows = rows.filter(
      (row) => row.id !== "husband" && row.id !== "wives" && row.share > 0,
    );

    const eligibleTotal = eligibleRows.reduce((sum, row) => sum + row.share, 0);

    if (eligibleTotal > EPSILON) {
      eligibleRows.forEach((row) => {
        row.share += remaining * (row.share / eligibleTotal);
      });

      raddApplied = true;
    }
  }

  /* -------------------------------------------------------
     15. FINAL TOTAL
  ------------------------------------------------------- */

  const totalShare = rows.reduce((sum, row) => sum + row.share, 0);

  const unallocatedShare = Math.max(0, 1 - totalShare);

  if (unallocatedShare > EPSILON) {
    excluded.push(
      `অবণ্টিত অংশ: ${bn(unallocatedShare * 100)}%। প্রদত্ত তথ্য অনুযায়ী অবশিষ্ট সম্পত্তির সম্পূর্ণ বণ্টন সম্ভব হয়নি।`,
    );
  }

  /* -------------------------------------------------------
     16. EXCLUDED HEIRS
  ------------------------------------------------------- */

  const allocatedIds = new Set(rows.map((row) => row.id));

  heirFields.forEach((id) => {
    if (count[id] > 0 && !allocatedIds.has(id)) {
      if (!excluded.some((item) => item.startsWith(labels[id]))) {
        excluded.push(
          `${labels[id]}: প্রদত্ত উত্তরাধিকারী বিন্যাসে কোনো অংশ বরাদ্দ হয়নি।`,
        );
      }
    }
  });

  /* -------------------------------------------------------
     17. INDIVIDUAL RESULTS
  ------------------------------------------------------- */

  const individualRows = createIndividualRows(rows);

  const individualTotal = individualRows.reduce(
    (sum, row) => sum + row.share,
    0,
  );

  const individualResults = individualRows.map((row) => ({
    ...row,
    amount: netEstate * row.share,
    land: landArea * row.share,
    percentage: row.share * 100,
  }));

  const allocatedAmount = individualTotal * netEstate;
  const allocatedLand = individualTotal * landArea;

  /* -------------------------------------------------------
     18. CALCULATION DETAILS
  ------------------------------------------------------- */

  details.push(
    {
      title: "মোট নগদ সম্পত্তি",
      value: `${money(estate)} টাকা`,
    },
    {
      title: "দাফন-কাফনের খরচ",
      value: `- ${money(funeral)} টাকা`,
    },
    {
      title: "ঋণ ও দেনা",
      value: `- ${money(debts)} টাকা`,
    },
    {
      title: "ওসিয়ত",
      value: `- ${money(will)} টাকা`,
    },
    {
      title: "বণ্টনযোগ্য নগদ সম্পত্তি",
      value: `${money(netEstate)} টাকা`,
      highlight: true,
    },
    {
      title: "মোট জমি",
      value: `${bn(landArea)} শতাংশ`,
    },
    {
      title: "বণ্টিত জমি",
      value: `${bn(allocatedLand)} শতাংশ`,
      highlight: true,
    },
  );

  details.push({
    title: "আসাবা",
    value: residuaryApplied ? "প্রয়োগ করা হয়েছে" : "প্রয়োগ করা হয়নি",
  });

  if (awlApplied) {
    details.push({
      title: "আউল",
      value: "প্রয়োগ করা হয়েছে",
    });
  }

  if (raddApplied) {
    details.push({
      title: "রদ্দ",
      value: "প্রয়োগ করা হয়েছে",
    });
  }

  /* -------------------------------------------------------
     19. RESULT OBJECT
  ------------------------------------------------------- */

  const resultData = {
    deceasedName,
    gender,
    count,
    individualResults,
    estate,
    netEstate,
    landArea,
    funeral,
    debts,
    will,
    allocatedAmount,
    allocatedLand,
    individualTotal,
    unallocatedShare,
    details,
    excluded,
    awlApplied,
    raddApplied,
    residuaryApplied,
  };

  lastCalculation = resultData;

  renderResults(resultData);

  $("results")?.classList.remove("hidden");

  updatePrintDate();
  buildPrintInputDetails();

  renderPieChart(individualResults, unallocatedShare);

  if (window.lucide) {
    lucide.createIcons();
  }

  setTimeout(() => {
    $("results")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, 100);
}

/* =========================================================
   PRINT REPORT - DATE
========================================================= */

function updatePrintDate() {
  const printDate = $("printDate");

  if (printDate) {
    printDate.textContent = new Date().toLocaleDateString("bn-BD", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }
}

function getGenderLabel() {
  return $("gender")?.value === "male" ? "পুরুষ" : "নারী";
}

/* =========================================================
   PRINT REPORT - INPUT DETAILS
========================================================= */

function buildPrintInputDetails() {
  const results = $("results");
  if (!results) return;

  let section = $("printInputDetails");

  if (!section) {
    section = document.createElement("section");
    section.id = "printInputDetails";
    section.className = "hidden print-only";

    const printHeader = results.querySelector(".print-only");

    if (printHeader) {
      printHeader.insertAdjacentElement("afterend", section);
    } else {
      results.insertBefore(section, results.firstChild);
    }
  }

  const data = lastCalculation;
  if (!data) return section;

  const assetRows = [
    ["মোট নগদ সম্পত্তি", `${money(data.estate)} টাকা`],
    ["দাফন-কাফনের খরচ", `${money(data.funeral)} টাকা`],
    ["ঋণ ও দেনা", `${money(data.debts)} টাকা`],
    ["ওসিয়ত", `${money(data.will)} টাকা`],
    ["বণ্টনযোগ্য নগদ সম্পত্তি", `${money(data.netEstate)} টাকা`],
    ["মোট জমি", `${bn(data.landArea)} শতাংশ`],
  ];

  const familyRows = heirFields
    .filter((id) => data.count[id] > 0)
    .map((id) => [labels[id], bn(data.count[id], 0)]);

  section.innerHTML = `
    <div class="mb-5 border border-slate-300 rounded-lg overflow-hidden">
      <h3 class="bg-slate-100 text-slate-900 font-bold px-4 py-3">
        ১. মৃত ব্যক্তির পরিচয় ও সম্পত্তির বিবরণ
      </h3>

      <div class="p-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <span class="text-slate-500">মৃত ব্যক্তির নাম:</span>
          <strong>${escapeHTML(data.deceasedName)}</strong>
        </div>

        <div>
          <span class="text-slate-500">লিঙ্গ:</span>
          <strong>${data.gender === "male" ? "পুরুষ" : "নারী"}</strong>
        </div>
      </div>

      <table class="w-full text-sm border-collapse">
        <thead>
          <tr class="bg-slate-50">
            <th class="text-left p-2 border">সম্পত্তির বিবরণ</th>
            <th class="text-right p-2 border">পরিমাণ</th>
          </tr>
        </thead>
        <tbody>
          ${assetRows
            .map(
              (row) => `
            <tr>
              <td class="p-2 border">${escapeHTML(row[0])}</td>
              <td class="p-2 border text-right">${escapeHTML(row[1])}</td>
            </tr>
          `,
            )
            .join("")}
        </tbody>
      </table>
    </div>

    <div class="mb-5 border border-slate-300 rounded-lg overflow-hidden">
      <h3 class="bg-slate-100 text-slate-900 font-bold px-4 py-3">
        ২. জীবিত উত্তরাধিকারীদের প্রদত্ত তথ্য
      </h3>

      ${
        familyRows.length
          ? `
            <table class="w-full text-sm border-collapse">
              <thead>
                <tr class="bg-slate-50">
                  <th class="text-left p-2 border">উত্তরাধিকারীর সম্পর্ক</th>
                  <th class="text-right p-2 border">সংখ্যা</th>
                </tr>
              </thead>
              <tbody>
                ${familyRows
                  .map(
                    (row) => `
                  <tr>
                    <td class="p-2 border">${escapeHTML(row[0])}</td>
                    <td class="p-2 border text-right">${escapeHTML(row[1])}</td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
          `
          : `
            <p class="p-4 text-sm text-slate-600">
              কোনো উত্তরাধিকারীর তথ্য প্রদান করা হয়নি।
            </p>
          `
      }
    </div>

    <p class="text-xs text-slate-500 mb-4">
      এই রিপোর্ট প্রদত্ত তথ্যের ভিত্তিতে তৈরি করা হয়েছে।
      জটিল উত্তরাধিকার, বঞ্চনা, ওসিয়ত এবং অন্যান্য আইনগত বিষয়
      যোগ্য আইনজ্ঞের মাধ্যমে যাচাই করা প্রয়োজন।
    </p>
  `;

  return section;
}

/* =========================================================
   RENDER RESULTS
========================================================= */

function renderResults(data) {
  const {
    individualResults,
    netEstate,
    landArea,
    allocatedAmount,
    allocatedLand,
    individualTotal,
    unallocatedShare,
    details,
    excluded,
    awlApplied,
    raddApplied,
    residuaryApplied,
  } = data;

  const name = data.deceasedName || "নাম উল্লেখ করা হয়নি";

  if ($("reportName")) {
    $("reportName").textContent =
      `মৃত ব্যক্তি: ${name} · মোট উত্তরাধিকারী: ${bn(individualResults.length, 0)} জন`;
  }

  /* SUMMARY */

  if ($("summary")) {
    $("summary").innerHTML = `
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs font-semibold text-slate-500 mb-2">বণ্টনযোগ্য সম্পত্তি</p>
        <p class="text-xl font-bold text-primary-800 tabular-nums">${money(netEstate)} ৳</p>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs font-semibold text-slate-500 mb-2">মোট জমি</p>
        <p class="text-xl font-bold text-slate-900 tabular-nums">${bn(landArea)} শতাংশ</p>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs font-semibold text-slate-500 mb-2">মোট উত্তরাধিকারী</p>
        <p class="text-xl font-bold text-slate-900 tabular-nums">${bn(individualResults.length, 0)} জন</p>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <p class="text-xs font-semibold text-slate-500 mb-2">বণ্টিত অংশ</p>
        <p class="text-xl font-bold text-primary-800 tabular-nums">${bn(individualTotal * 100)}%</p>
      </div>
    `;
  }

  /* INDIVIDUAL TABLE */

  const tbody = $("resultRows");

  if (tbody) {
    if (individualResults.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="px-5 py-8 text-center text-slate-500">
            প্রদত্ত তথ্য অনুযায়ী কোনো উত্তরাধিকারীর অংশ নির্ধারণ করা যায়নি।
          </td>
        </tr>
      `;
    } else {
      tbody.innerHTML = individualResults
        .map(
          (row) => `
        <tr>
          <td class="px-5 py-4 font-semibold text-slate-800">
            ${escapeHTML(row.label)}
          </td>
          <td class="px-5 py-4 text-slate-600">
            ${escapeHTML(formatShare(row.share))}
          </td>
          <td class="px-5 py-4 text-slate-700 font-semibold">
            ${bn(row.percentage)}%
          </td>
          <td class="px-5 py-4 text-primary-800 font-semibold">
            ${bn(row.land)} শতাংশ
          </td>
          <td class="px-5 py-4 text-right font-bold text-slate-900">
            ${money(row.amount)} ৳
          </td>
        </tr>
      `,
        )
        .join("");
    }
  }

  /* CALCULATION DETAILS */

  if ($("calculationDetails")) {
    $("calculationDetails").innerHTML = details
      .map(
        (item) => `
      <div class="flex justify-between items-start gap-4 py-2 border-b border-slate-100 last:border-0 ${
        item.highlight ? "font-bold text-primary-800" : "text-slate-600"
      }">
        <span>${escapeHTML(item.title)}</span>
        <span class="text-right">${escapeHTML(item.value)}</span>
      </div>
    `,
      )
      .join("");
  }

  /* WARNINGS */

  const warningItems = [...excluded];

  const remoteHeirs = [
    "fullNephews",
    "consNephews",
    "paternalUncles",
    "cousins",
  ];

  if (remoteHeirs.some((id) => getNumber(id) > 0)) {
    warningItems.push(
      "দূরবর্তী আসাবাদের পূর্ণ শ্রেণিবিন্যাস, একই স্তরের একাধিক আত্মীয় এবং বিশেষ বঞ্চনার বিধান পৃথকভাবে যাচাই করা প্রয়োজন।",
    );
  }

  if (
    getNumber("grandfather") > 0 &&
    getNumber("fullBrothers") +
      getNumber("fullSisters") +
      getNumber("consBrothers") +
      getNumber("consSisters") >
      0
  ) {
    warningItems.push(
      "দাদার সঙ্গে ভাই-বোনের উত্তরাধিকার বিষয়ে হানাফি আইনের বিশেষ বিধান রয়েছে। এই ফলাফলকে চূড়ান্ত হিসেবে ব্যবহার করা যাবে না।",
    );
  }

  if (getNumber("will") > 0) {
    warningItems.push(
      "ওসিয়তের বৈধতা, এক-তৃতীয়াংশ সীমা, প্রাপক এবং উত্তরাধিকারীদের সম্মতি পৃথকভাবে যাচাই করা প্রয়োজন।",
    );
  }

  if (getNumber("funeral") + getNumber("debts") > 0 && landArea > 0) {
    warningItems.push(
      "দাফন-কাফনের খরচ ও ঋণ নগদ সম্পত্তি থেকে বাদ দেওয়া হয়েছে। নগদ অর্থ অপর্যাপ্ত হলে জমি থেকে দায় পরিশোধের বিষয়টি আলাদাভাবে হিসাব করতে হবে।",
    );
  }

  if ($("excludedHeirs")) {
    $("excludedHeirs").innerHTML = warningItems.length
      ? warningItems
          .map(
            (item) => `
          <div class="flex items-start gap-2 p-3 bg-amber-50 border border-amber-100 rounded-lg text-amber-900">
            <span>⚠</span>
            <p>${escapeHTML(item)}</p>
          </div>
        `,
          )
          .join("")
      : `
          <p class="text-emerald-700 bg-emerald-50 border border-emerald-100 p-3 rounded-lg">
            প্রদত্ত তথ্য অনুযায়ী কোনো অতিরিক্ত সতর্কতা শনাক্ত করা হয়নি।
          </p>
        `;
  }

  /* VERIFICATION */

  const allocatedPercentage = individualTotal * 100;
  const unallocatedPercentage = unallocatedShare * 100;

  if ($("verification")) {
    $("verification").innerHTML = `
      <div class="grid sm:grid-cols-2 gap-3">
        <div class="p-3 rounded-lg bg-white border border-slate-200">
          <p class="text-xs text-slate-500">মোট বণ্টিত অংশ</p>
          <p class="font-bold text-primary-800 mt-1">${bn(allocatedPercentage)}%</p>
        </div>

        <div class="p-3 rounded-lg bg-white border border-slate-200">
          <p class="text-xs text-slate-500">অবণ্টিত অংশ</p>
          <p class="font-bold text-amber-700 mt-1">${bn(unallocatedPercentage)}%</p>
        </div>

        <div class="p-3 rounded-lg bg-white border border-slate-200">
          <p class="text-xs text-slate-500">বণ্টিত নগদ অর্থ</p>
          <p class="font-bold text-slate-900 mt-1">${money(allocatedAmount)} ৳</p>
        </div>

        <div class="p-3 rounded-lg bg-white border border-slate-200">
          <p class="text-xs text-slate-500">বণ্টিত জমি</p>
          <p class="font-bold text-slate-900 mt-1">${bn(allocatedLand)} শতাংশ</p>
        </div>
      </div>

      <div class="mt-4 p-3 rounded-lg ${
        unallocatedShare > EPSILON
          ? "bg-amber-50 text-amber-900 border border-amber-200"
          : "bg-emerald-50 text-emerald-800 border border-emerald-200"
      }">
        ${
          unallocatedShare > EPSILON
            ? "সতর্কতা: সম্পত্তির কিছু অংশ অবণ্টিত রয়েছে।"
            : "গণনাকৃত অংশের যোগফল ১০০%।"
        }
      </div>

      <p class="text-xs text-slate-500 mt-3">
        ${awlApplied ? "আউল প্রয়োগ করা হয়েছে। " : ""}
        ${raddApplied ? "রদ্দ প্রয়োগ করা হয়েছে। " : ""}
        ${residuaryApplied ? "আসাবা প্রয়োগ করা হয়েছে। " : ""}
        এটি একটি শিক্ষামূলক প্রাথমিক হিসাব; পূর্ণাঙ্গ আইনি যাচাইয়ের বিকল্প নয়।
      </p>
    `;
  }
}

/* =========================================================
   PIE CHART
========================================================= */

function renderPieChart(individualRows, unallocatedShare = 0) {
  const chartContainer = $("pieChart");
  const legendContainer = $("pieLegend");
  const note = $("pieChartNote");

  if (!chartContainer || !legendContainer) return;

  const chartData = individualRows
    .filter((row) => row.share > 0)
    .map((row) => ({
      label: row.label,
      value: row.share * 100,
    }));

  if (unallocatedShare > EPSILON) {
    chartData.push({
      label: "অবণ্টিত অংশ",
      value: unallocatedShare * 100,
      unallocated: true,
    });
  }

  chartContainer.innerHTML = "";
  legendContainer.innerHTML = "";

  if (chartData.length === 0) {
    chartContainer.innerHTML = `
      <div class="w-full h-full flex items-center justify-center text-sm text-slate-500">
        প্রদর্শনের মতো কোনো তথ্য নেই।
      </div>
    `;

    if (note) {
      note.textContent = "উত্তরাধিকারীর অংশ নির্ধারণ করা যায়নি।";
    }

    return;
  }

  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  const radius = 100;
  const center = 120;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  let circles = "";

  chartData.forEach((item, index) => {
    const percentage = total > 0 ? item.value / total : 0;
    const dash = percentage * circumference;

    const color = item.unallocated
      ? "#94a3b8"
      : chartColors[index % chartColors.length];

    circles += `
      <circle
        cx="${center}"
        cy="${center}"
        r="${radius}"
        fill="none"
        stroke="${color}"
        stroke-width="35"
        stroke-dasharray="${dash} ${circumference - dash}"
        stroke-dashoffset="${-offset}"
        transform="rotate(-90 ${center} ${center})"
      >
        <title>${escapeHTML(item.label)}: ${bn(item.value)}%</title>
      </circle>
    `;

    offset += dash;
  });

  chartContainer.innerHTML = `
    <svg viewBox="0 0 240 240"
      role="img"
      aria-label="উত্তরাধিকারীদের অংশের Pie Chart"
      class="w-full h-full">
      ${circles}
      <circle cx="120" cy="120" r="65" fill="#ffffff"/>
      <text x="120" y="112" text-anchor="middle"
        font-size="13" fill="#64748b">মোট বণ্টন</text>
      <text x="120" y="137" text-anchor="middle"
        font-size="21" font-weight="700" fill="#064536">
        ${bn(total)}%
      </text>
    </svg>
  `;

  legendContainer.innerHTML = chartData
    .map((item, index) => {
      const color = item.unallocated
        ? "#94a3b8"
        : chartColors[index % chartColors.length];

      return `
      <div class="flex items-center justify-between gap-3 text-sm">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-3 h-3 rounded-sm shrink-0"
            style="background:${color}"></span>
          <span class="text-slate-700">${escapeHTML(item.label)}</span>
        </div>
        <span class="font-semibold text-slate-900 tabular-nums shrink-0">
          ${bn(item.value)}%
        </span>
      </div>
    `;
    })
    .join("");

  if (note) {
    note.textContent =
      "চার্টে প্রত্যেক উত্তরাধিকারীর ব্যক্তিগত অংশ দেখানো হয়েছে। অবণ্টিত অংশ থাকলে সেটিও আলাদাভাবে দেখানো হয়েছে।";
  }
}

/* =========================================================
   PRINT STYLES
========================================================= */

function installPrintStyles() {
  if ($("inheritancePrintStyles")) return;

  const style = document.createElement("style");

  style.id = "inheritancePrintStyles";

  style.textContent = `
    @media print {
      @page {
        size: A4 portrait;
        margin: 12mm;
      }

      html, body {
        background: #fff !important;
        color: #111827 !important;
        height: auto !important;
        overflow: visible !important;
      }

      body {
        font-size: 10pt !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .no-print,
      header,
      footer,
      aside,
      button,
      #calculatorError {
        display: none !important;
      }

      main {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        padding: 0 !important;
        margin: 0 !important;
      }

      #results {
        display: block !important;
        visibility: visible !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        overflow: visible !important;
      }

      #results > * {
        visibility: visible !important;
      }

      .print-only {
        display: block !important;
      }

      #printInputDetails {
        display: block !important;
      }

      #summary {
        display: grid !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 8px !important;
      }

      #results .overflow-x-auto {
        overflow: visible !important;
      }

      #results table {
        width: 100% !important;
        min-width: 0 !important;
        border-collapse: collapse !important;
        table-layout: auto !important;
      }

      #results thead {
        display: table-header-group !important;
      }

      #results tr {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }

      #results th,
      #results td {
        border: 1px solid #cbd5e1 !important;
        padding: 6px !important;
        font-size: 9pt !important;
        color: #111827 !important;
      }

      #results th {
        background: #e8efec !important;
        color: #064536 !important;
      }

      #results .panel {
        border: 1px solid #cbd5e1 !important;
        border-radius: 5px !important;
        padding: 12px !important;
        margin-bottom: 12px !important;
        break-inside: auto !important;
      }

      #results svg {
        max-width: 220px !important;
        max-height: 220px !important;
      }

      #pieChart {
        max-width: 220px !important;
        margin: auto !important;
      }

      #pieLegend {
        display: block !important;
      }

      #results h2,
      #results h3 {
        break-after: avoid !important;
        page-break-after: avoid !important;
      }

      #results .print-only table th,
      #results .print-only table td {
        border: 1px solid #cbd5e1 !important;
      }

      #results .print-only h3 {
        background: #edf2f0 !important;
        padding: 8px !important;
      }

      #results .text-white {
        color: #111827 !important;
      }

      #results .bg-primary-900,
      #results .bg-primary-800 {
        background: #e8efec !important;
      }

      #results .text-primary-800,
      #results .text-primary-900 {
        color: #064536 !important;
      }
    }
  `;

  document.head.appendChild(style);
}

/* =========================================================
   PRINT HANDLER
========================================================= */

function preparePrintReport() {
  if (!lastCalculation) {
    showError("প্রথমে উত্তরাধিকার হিসাব করুন।");
    return;
  }

  buildPrintInputDetails();
  updatePrintDate();
}

window.addEventListener("beforeprint", preparePrintReport);

/* =========================================================
   RESET
========================================================= */

function resetCalculator() {
  const confirmed = confirm("আপনি কি সব তথ্য মুছে নতুন করে শুরু করতে চান?");

  if (!confirmed) return;

  if ($("deceasedName")) {
    $("deceasedName").value = "";
  }

  $("gender").value = "male";

  $("estate").value = "";
  $("landArea").value = "0";

  $("funeral").value = "0";
  $("debts").value = "0";
  $("will").value = "0";

  heirFields.forEach((id) => {
    const input = $(id);
    if (input) input.value = "0";
  });

  updateSpouseInput();
  clearError();

  $("results")?.classList.add("hidden");

  [
    "summary",
    "resultRows",
    "calculationDetails",
    "excludedHeirs",
    "verification",
    "pieChart",
    "pieLegend",
  ].forEach((id) => {
    if ($(id)) $(id).innerHTML = "";
  });

  if ($("pieChartNote")) {
    $("pieChartNote").textContent = "";
  }

  if ($("reportName")) {
    $("reportName").textContent = "";
  }

  $("printInputDetails")?.remove();

  lastCalculation = null;

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
}

/* =========================================================
   EVENT LISTENERS
========================================================= */

$("gender")?.addEventListener("change", updateSpouseInput);

$("calculateBtn")?.addEventListener("click", calculateInheritance);

$("resetBtn")?.addEventListener("click", resetCalculator);

document.addEventListener("click", (event) => {
  const printButton = event.target.closest('button[onclick="window.print()"]');

  if (printButton) {
    event.preventDefault();

    if (!lastCalculation) {
      showError("প্রথমে উত্তরাধিকার হিসাব করুন।");
      return;
    }

    preparePrintReport();
    window.print();
  }
});

/* =========================================================
   INITIAL SETUP
========================================================= */

installPrintStyles();
updateSpouseInput();

if (window.lucide) {
  lucide.createIcons();
}
