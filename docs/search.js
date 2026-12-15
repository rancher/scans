// The search query is untrusted, because it can come from the URL (`?q=`). It
// is only used as the value of the search bar, compared with the text of the
// cells and set in the URL with URLSearchParams, and never written as HTML.
const MAX_QUERY_LENGTH = 64;

// cleanQuery removes the control and bidirectional characters of a query and
// caps it at MAX_QUERY_LENGTH characters, without splitting a surrogate pair.
function cleanQuery(q) {
    return String(q ?? "")
        .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "")
        .slice(0, MAX_QUERY_LENGTH)
        .replace(/[\ud800-\udbff]$/, "");
}

function search() {
    const bar = document.getElementById("searchBar");
    const rawQuery = cleanQuery(bar.value);
    if (bar.value !== rawQuery) {
        bar.value = rawQuery;
    }
    // The spaces around the query are ignored, but not in the bar, so that
    // the ones typed between words are kept.
    const trimmed = rawQuery.trim();
    const query = trimmed.toUpperCase();

    // Keep the query in the URL, so that the filtered page can be shared.
    const url = new URL(location.href);
    if (trimmed) {
        url.searchParams.set("q", trimmed);
    } else {
        url.searchParams.delete("q");
    }
    history.replaceState(null, "", url);
    const tables = document.querySelectorAll(".cves_table");

    // The "hide VEXed" toggle only affects what is displayed; it never changes
    // the underlying rows/data. VEXed CVEs are the "not affected" rows.
    let hideVexedEl = document.getElementById("toggleVexed");
    let hideVexed = hideVexedEl ? hideVexedEl.checked : false;
    // The "only fixed" toggle shows the CVEs with a fixed image in a newer
    // release, whose fix cells have the fix-available class.
    const onlyFixedEl = document.getElementById("toggleFixed");
    const onlyFixed = onlyFixedEl ? onlyFixedEl.checked : false;

    let found = 0;
    tables.forEach(function (table) {
        const tr = table.rows;
        if (!tr.length) return;

        // The status column is found by its header. It is matched with
        // startsWith() in order for `affected` to not match `not affected`
        // entries.
        const statusCol = Array.from(tr[0].cells).findIndex(c => c.textContent.trim().toUpperCase() === "STATUS");

        for (var i = 1; i < tr.length; i++) {
            let matches = Array.from(tr[i].cells).some((c, col) => {
                const text = c.textContent.toUpperCase();
                return col === statusCol ? text.startsWith(query) : text.includes(query);
            });

            if (hideVexed && tr[i].classList.contains("not_affected")) {
                matches = false;
            }
            if (onlyFixed && !tr[i].querySelector(".fix-available")) {
                matches = false;
            }

            if (matches) {
                // Open the collapsed fixes only when they hold the match.
                tr[i].querySelectorAll("details.fix-more").forEach(function (d) {
                    const text = Array.from(d.childNodes)
                        .filter(n => n.nodeName !== "SUMMARY")
                        .map(n => n.textContent).join("").toUpperCase();
                    if (query !== "" && text.includes(query)) d.open = true;
                });
                tr[i].style.display = "";
                found++;
            } else {
                tr[i].style.display = "none";
            }
        }
    });

    const searchCount = document.getElementById("search_count");
    searchCount.style.display = "";
    if (query == "") {
        searchCount.textContent = "Total results: " + found;
    } else {
        searchCount.textContent = "Found " + found + " results";
    }
}

// Bind the search bar and the toggles, and restore the query kept in the URL.
(function () {
    const bar = document.getElementById("searchBar");
    if (!bar) {
        return;
    }
    bar.addEventListener("input", search);
    ["toggleVexed", "toggleFixed"].forEach(function (id) {
        const toggle = document.getElementById(id);
        if (toggle) {
            toggle.addEventListener("change", search);
        }
    });
    const q = cleanQuery(new URLSearchParams(location.search).get("q")).trim();
    if (q) {
        bar.value = q;
        search();
    }
})();
