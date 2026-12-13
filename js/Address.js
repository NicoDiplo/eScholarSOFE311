// Cascading Philippine location dropdowns (Region > Province > City/Municipality > Barangay)
// Data: PSGC API, https://psgc.gitlab.io/api
//
// Used on two kinds of pages:
//  - Forms (e.g. Register): the first option is a disabled prompt ("Select a region").
//  - Filters: add data-filter to the #region select. The first option becomes a
//    selectable "All ..." choice and nothing is required.
//
// Optional: data-restrict="santa-rosa" on the #region select disables every
// option that is not in City of Santa Rosa, Laguna.
(function () {
    const API = 'https://psgc.gitlab.io/api';

    const regionSelect = document.getElementById('region');
    const provinceSelect = document.getElementById('province');
    const citySelect = document.getElementById('city');
    const barangaySelect = document.getElementById('barangay');
    const errorBox = document.getElementById('addressError');

    if (!regionSelect) return;

    const isFilter = regionSelect.hasAttribute('data-filter');

    const TEXT = isFilter
        ? {
              region: 'All regions',
              province: 'All provinces',
              city: 'All cities and municipalities',
              barangay: 'All barangays',
          }
        : {
              region: 'Select a region',
              province: 'Select a province',
              city: 'Select a city or municipality',
              barangay: 'Select a barangay',
          };

    // Which options stay enabled when data-restrict="santa-rosa" is set.
    // Matching is by name, loosely, so small naming differences in the data still work.
    const MATCH =
        regionSelect.dataset.restrict === 'santa-rosa'
            ? {
                  region: (name) => /calabarzon|iv-a/i.test(name),
                  province: (name) => /^laguna$/i.test(name),
                  city: (name) => /^(city of )?(sta\.?|santa) rosa( city)?$/i.test(name),
                  barangay: null, // every barangay inside Santa Rosa
              }
            : { region: null, province: null, city: null, barangay: null };

    // The option's value is the place name (what gets submitted).
    // Its PSGC code is kept in data-code and used for the next lookup.
    // The placeholder option has no code, so this returns undefined for it.
    function codeOf(select) {
        const option = select.selectedOptions[0];
        return option ? option.dataset.code : undefined;
    }

    async function getList(path) {
        const response = await fetch(`${API}/${path}/`);
        if (response.status === 404) return [];
        if (!response.ok) throw new Error(`Request failed: ${response.status}`);
        return response.json();
    }

    const version = new Map(); // bumps whenever a select is reset, so late responses can be ignored

    function setPlaceholder(select, text, disabled) {
        version.set(select, (version.get(select) || 0) + 1);
        const option = new Option(text, '', true, true);
        option.disabled = !isFilter; // in a filter, "All ..." stays selectable
        select.replaceChildren(option);
        select.disabled = disabled;
    }

    function fill(select, items, placeholder, isAllowed) {
        setPlaceholder(select, placeholder, false);
        items
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .forEach((item) => {
                const option = new Option(item.name, item.name);
                option.dataset.code = item.code;
                if (isAllowed && !isAllowed(item.name)) option.disabled = true;
                select.append(option);
            });
    }

    function showError(message) {
        if (errorBox) errorBox.textContent = message;
    }

    async function load(select, path, placeholder, isAllowed) {
        setPlaceholder(select, 'Loading…', true);
        const v = version.get(select);
        try {
            const items = await getList(path);
            if (version.get(select) !== v) return null; // outdated response
            fill(select, items, placeholder, isAllowed);
            return items;
        } catch (error) {
            if (version.get(select) !== v) return null;
            setPlaceholder(select, placeholder, true);
            showError('Could not load location options. Check your connection and reload the page.');
            return null;
        }
    }

    function resetBelow(level) {
        if (level <= 1) {
            setPlaceholder(provinceSelect, TEXT.province, true);
            provinceSelect.required = !isFilter;
        }
        if (level <= 2) setPlaceholder(citySelect, TEXT.city, true);
        if (level <= 3) setPlaceholder(barangaySelect, TEXT.barangay, true);
    }

    // Region
    regionSelect.addEventListener('change', async () => {
        showError('');
        resetBelow(1);
        const regionCode = codeOf(regionSelect);
        if (!regionCode) return; // "All regions"

        const provinces = await load(provinceSelect, `regions/${regionCode}/provinces`, TEXT.province, MATCH.province);
        if (provinces === null || regionCode !== codeOf(regionSelect)) return;

        if (provinces.length === 0) {
            // Regions such as NCR have no provinces: submit the region name as the province
            provinceSelect.replaceChildren(new Option('Not applicable', regionSelect.value, true, true));
            provinceSelect.disabled = false; // a disabled select would not be submitted
            provinceSelect.required = false;
            await load(citySelect, `regions/${regionCode}/cities-municipalities`, TEXT.city, MATCH.city);
        }
    });

    // Province
    provinceSelect.addEventListener('change', async () => {
        showError('');
        resetBelow(2);
        const provinceCode = codeOf(provinceSelect);
        if (!provinceCode) return; // "All provinces"
        await load(citySelect, `provinces/${provinceCode}/cities-municipalities`, TEXT.city, MATCH.city);
    });

    // City or municipality
    citySelect.addEventListener('change', async () => {
        showError('');
        resetBelow(3);
        const cityCode = codeOf(citySelect);
        if (!cityCode) return; // "All cities and municipalities"
        await load(barangaySelect, `cities-municipalities/${cityCode}/barangays`, TEXT.barangay, MATCH.barangay);
    });

    // Initial load
    resetBelow(1);
    load(regionSelect, 'regions', TEXT.region, MATCH.region);
})();