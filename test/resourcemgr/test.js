/**
 * This program is free software; you can redistribute it and/or
 * modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation; under version 2
 * of the License (non-upgradable).
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program; if not, write to the Free Software
 * Foundation, Inc., 31 Milk St # 960789 Boston, MA 02196 USA.
 *
 * Copyright (c) 2026 (original work) Open Assessment Technologies SA;
 */
define([
    'jquery',
    'ui/resourcemgr',
    'ui/resourcemgr/assetSearchContract',
    'json!test/ui/resourcemgr/mocks/fixtures.json',
    'json!test/ui/searchModal/mocks/mocks.json',
    'jquery.mockjax'
], function ($, resourceMgr, contract, fixtures, searchModalMocks) {
    'use strict';

    const browseUrl = '/mock/resourcemgr/browse';
    const searchUrl = '/mock/resourcemgr/search';
    const downloadUrl = '/mock/resourcemgr/download';
    const assetClassUri = 'http://www.tao.lu/Ontologies/TAOMedia.rdf#Media';
    let advancedSearchEnabled = true;

    $.mockjaxSettings.logger = null;
    $.mockjaxSettings.responseTime = 1;

    /**
     * Remove residual Resource Manager DOM and mockjax handlers between tests.
     * @returns {void}
     */
    function clearDom() {
        $('#outside-container .resourcemgr').remove();
        $('#outside-container .modal-bg').remove();
        $('.criteria-dropdown-select2').remove();
        const $launcher = $('#launcher');
        $launcher.off();
        $launcher.removeData('ui.resourcemgr');
        $launcher.removeData();
        $(document).off('.resourcemgrContextRace');
        $.mockjax.clear();
    }

    /**
     * Register mockjax endpoints for Advanced Search status and ClassMetadata.
     * @returns {void}
     */
    function mockAdvancedSearchApis() {
        $.mockjax({
            url: '/mock/resourcemgr/advanced-search-status',
            dataType: 'json',
            response: function () {
                this.responseText = advancedSearchEnabled
                    ? searchModalMocks.mockedStatusEnabled
                    : searchModalMocks.mockedStatusDisabled;
            }
        });
        $.mockjax({
            url: /^\/mock\/resourcemgr\/class-metadata/,
            dataType: 'json',
            responseText: searchModalMocks.mockedAdvancedCriteria
        });
        // Fallback for default urlUtil.route endpoints used outside createManager overrides
        $.mockjax({
            url: new RegExp('AdvancedSearch'),
            dataType: 'json',
            response: function () {
                this.responseText = advancedSearchEnabled
                    ? searchModalMocks.mockedStatusEnabled
                    : searchModalMocks.mockedStatusDisabled;
            }
        });
        $.mockjax({
            url: new RegExp('ClassMetadata'),
            dataType: 'json',
            responseText: searchModalMocks.mockedAdvancedCriteria
        });
    }

    /**
     * @param {Object} fixture
     * @returns {Object}
     */
    function unwrapBrowseFixture(fixture) {
        return fixture && fixture.data ? fixture.data : fixture;
    }

    /**
     * Combined browse fixture for a folder path (legacy shape: folders + files in children).
     * @param {string} path
     * @returns {Object}
     */
    function combinedBrowseForPath(path) {
        return path === '/images' ? fixtures.browseImages : fixtures.browseRoot;
    }

    /**
     * Mockjax handler: split browse (`part=tree|list`) or legacy combined payload.
     * @param {Object} settings
     * @param {Object} [combinedWrapper]
     * @returns {void}
     */
    function respondSplitBrowse(settings, combinedWrapper) {
        const wrapper = combinedWrapper || combinedBrowseForPath(settings.data && settings.data.path);
        const data = unwrapBrowseFixture(wrapper);
        const part = settings.data && settings.data.part;

        if (part === 'tree') {
            this.responseText = {
                data: {
                    path: data.path,
                    label: data.label,
                    parentFolderPath: data.parentFolderPath,
                    permissions: data.permissions,
                    childrenLimit: data.childrenLimit,
                    total: data.total,
                    children: (data.children || []).filter(function (child) {
                        return child && child.path && !child.uri;
                    })
                }
            };
            return;
        }

        if (part === 'list') {
            const items = (data.children || []).filter(function (child) {
                return child && child.uri;
            });
            const pageSize =
                Number(settings.data && settings.data.pageSize) ||
                data.childrenLimit ||
                contract.DEFAULT_PAGE_SIZE;
            const page = Number(settings.data && settings.data.page) || 1;
            this.responseText = {
                data: {
                    path: data.path,
                    label: data.label,
                    items: items,
                    total: typeof data.total === 'number' ? data.total : items.length,
                    page: page,
                    pageSize: pageSize
                }
            };
            return;
        }

        this.responseText = wrapper;
    }

    /**
     * Register a browse mock that returns root or /images fixtures by path.
     * @returns {void}
     */
    function mockBrowse() {
        $.mockjax({
            url: browseUrl,
            dataType: 'json',
            response: function (settings) {
                respondSplitBrowse.call(this, settings);
            }
        });
    }

    /**
     * Register a search mockjax endpoint.
     * @param {function(Object): Object} responseFactory - Builds responseText from the mockjax settings
     * @returns {void}
     */
    function mockSearch(responseFactory) {
        $.mockjax({
            url: searchUrl,
            dataType: 'json',
            response: function (settings) {
                this.responseText = responseFactory(settings);
            }
        });
    }

    /**
     * Create a Resource Manager instance on #launcher with default test options.
     * @param {Object} [extra] - Optional overrides merged into the default options
     * @returns {jQuery} The launcher element with the plugin attached
     */
    function createManager(extra) {
        const $launcher = $('#launcher');
        const options = $.extend(
            true,
            {
                params: {
                    filters: 'image/png,audio/mpeg',
                    uri: 'http://myUri',
                    lang: 'en-US'
                },
                open: false,
                browseUrl: browseUrl,
                searchUrl: searchUrl,
                downloadUrl: downloadUrl,
                pathParam: 'path',
                root: 'local',
                path: '/',
                rootClassUri: assetClassUri,
                statusUrl: '/mock/resourcemgr/advanced-search-status',
                classMappingUrl: '/mock/resourcemgr/class-metadata',
                appendContainer: '#outside-container .tao-scope'
            },
            extra || {}
        );
        $launcher.resourcemgr(options);
        return $launcher;
    }

    /**
     * Fill the search input and click Search.
     * @param {jQuery} $modal - Resource Manager modal root
     * @param {string} text - Query text
     * @returns {void}
     */
    function runSearchFromUi($modal, text) {
        $modal.find('.asset-search-input').val(text);
        $modal.find('.asset-search-submit').trigger('click');
    }

    /**
     * Poll until the file table has rows or timeout.
     * @param {jQuery} $modal - Resource Manager modal root
     * @param {function(): void} callback
     * @returns {void}
     */
    function whenTableRows($modal, callback) {
        const started = Date.now();
        (function poll() {
            if ($modal.find('.files-list tr').length) {
                callback();
                return;
            }
            if (Date.now() - started > 2000) {
                callback();
                return;
            }
            window.setTimeout(poll, 20);
        })();
    }

    /**
     * Browse mock that resolves currentAsset context payloads.
     * @param {function(Object): Object} resolveFactory - Builds resolve response from mockjax settings
     * @returns {void}
     */
    function mockBrowseWithCurrentAssetResolve(resolveFactory) {
        $.mockjax({
            url: browseUrl,
            dataType: 'json',
            response: function (settings) {
                if (settings.data && settings.data.currentAsset) {
                    const payload = resolveFactory.call(this, settings);
                    if (typeof payload !== 'undefined') {
                        this.responseText = payload;
                    }
                    return;
                }
                respondSplitBrowse.call(this, settings);
            }
        });
    }

    QUnit.module('assetSearchContract');

    QUnit.test('builds request params and normalizes responses', function (assert) {
        assert.expect(18);

        assert.equal(contract.DEFAULT_PAGE_SIZE, 11, 'default page size matches browse list');

        const params = contract.buildSearchRequestParams({
            path: '/images',
            query: 'cat',
            sort: contract.DEFAULT_SORT,
            page: 2,
            pageSize: 10,
            pathParam: 'path',
            params: { uri: 'item-1', filters: 'image/png' }
        });

        assert.equal(params.path, '/images', 'scope path is set');
        assert.equal(params.query, 'cat', 'query is set');
        assert.equal(params.sortBy, 'label', 'default sort field is label');
        assert.equal(params.page, 2, 'page is set');
        assert.equal(typeof params.metadata, 'undefined', 'metadata omitted when empty');

        const defaultPageSize = contract.buildSearchRequestParams({
            path: '/',
            query: '',
            sort: contract.DEFAULT_SORT,
            page: 1
        });
        assert.equal(defaultPageSize.pageSize, 11, 'buildSearchRequestParams applies DEFAULT_PAGE_SIZE');

        const withMetadata = contract.buildSearchRequestParams({
            path: '/images',
            query: '',
            metadata: { 'http://example/Language': 'http://example/Langja-JP' },
            sort: contract.DEFAULT_SORT,
            page: 1
        });
        assert.equal(withMetadata.query, '', 'query can be empty when metadata is set');
        assert.equal(
            withMetadata.metadata['http://example/Language'],
            'http://example/Langja-JP',
            'metadata map is attached'
        );

        const fromState = contract.buildMetadataFromCriteriaState({
            textProp: {
                propertyUri: 'inBothTextParentUri',
                type: 'text',
                rendered: true,
                value: 'alpha'
            },
            listProp: {
                propertyUri: 'inBothListParentUri',
                type: 'list',
                rendered: true,
                value: ['value1', 'value2']
            },
            idle: { propertyUri: 'x', type: 'text', rendered: false, value: 'nope' }
        });
        assert.deepEqual(
            fromState,
            { inBothTextParentUri: 'alpha', inBothListParentUri: 'value1' },
            'criteria state maps to metadata (list uses first value)'
        );

        const normalized = contract.normalizeSearchResponse(fixtures.searchResults);
        assert.equal(normalized.items.length, 2, 'items are normalized');
        assert.equal(normalized.total, 2, 'total is preserved');
        assert.strictEqual(normalized.includesSubfolders, true, 'includesSubfolders defaults to true');
        assert.strictEqual(
            contract.normalizeSearchResponse({ items: [], total: 0, includesSubfolders: false }).includesSubfolders,
            false,
            'includesSubfolders false is preserved'
        );
        assert.equal(
            contract.resolveServiceUnavailableSearchMessage(
                { status: 503, responseText: '{"message":"Search temporarily unavailable"}' },
                'fallback'
            ),
            'Search temporarily unavailable',
            '503 JSON body message is preferred'
        );
        assert.equal(
            contract.resolveServiceUnavailableSearchMessage({ status: 500 }, 'fallback'),
            'fallback',
            'non-503 responses keep the fallback message'
        );
        assert.equal(
            contract.normalizeSearchResponse({ items: [{ uri: 'a' }], total: null }).total,
            1,
            'null total falls back to items length'
        );

        const sorted = contract.sortAssetItems(
            [{ name: 'banner.png' }, { name: 'intro.mp3' }],
            { field: 'label', direction: 'desc' }
        );
        assert.equal(sorted[0].name, 'intro.mp3', 'label desc puts intro first');
    });

    QUnit.test('canSubmitScopedAssetSearch gates text length and incomplete metadata', function (assert) {
        assert.expect(6);

        assert.ok(!contract.canSubmitScopedAssetSearch('ab', null), 'short query alone is blocked');
        assert.ok(contract.canSubmitScopedAssetSearch('abc', null), 'query with 3 chars is allowed');
        assert.ok(
            !contract.canSubmitScopedAssetSearch('', {
                lang: { type: 'text', rendered: true, propertyUri: 'p', value: '   ' }
            }),
            'rendered text filter without value blocks search'
        );
        assert.ok(
            contract.canSubmitScopedAssetSearch('', {
                lang: { type: 'text', rendered: true, propertyUri: 'p', value: 'ja' }
            }),
            'metadata-only search is allowed when values are complete'
        );
        assert.ok(
            contract.canSubmitScopedAssetSearch('ab', {
                lang: { type: 'text', rendered: true, propertyUri: 'p', value: 'ja' }
            }),
            'short query does not block when metadata is complete'
        );
        assert.ok(
            !contract.canSubmitScopedAssetSearch('abc', {
                lang: { type: 'text', rendered: true, propertyUri: 'p', value: '' }
            }),
            'valid query is blocked while an empty filter card remains'
        );
    });

    QUnit.test('local fallback matches BE token prefix rules', function (assert) {
        assert.expect(5);

        const base = {
            items: [
                { uri: 'asset://colorbars', name: 'colorbars.mp4', mime: 'video/mp4' },
                { uri: 'asset://mycolor', name: 'mycolor.mp4', mime: 'video/mp4' },
                { uri: 'asset://grade', name: 'color-grade.png', mime: 'image/png' }
            ],
            total: 3,
            page: 1,
            pageSize: 10
        };

        const color = contract.applyLocalSearchFallback(base, { query: 'color' });
        assert.deepEqual(
            color.items.map(function (item) {
                return item.uri;
            }),
            ['asset://grade', 'asset://colorbars'],
            'prefix match keeps color-grade and colorbars (label asc), not mycolor'
        );

        const multi = contract.applyLocalSearchFallback(base, { query: 'color grade' });
        assert.equal(multi.total, 1, 'all tokens required (AND)');
        assert.equal(multi.items[0].uri, 'asset://grade', 'color-grade matches both tokens');

        const delimiterOnly = contract.applyLocalSearchFallback(base, { query: '---' });
        assert.equal(delimiterOnly.total, 0, 'delimiter-only query yields empty like BE');

        const substring = contract.applyLocalSearchFallback(base, { query: 'olor' });
        assert.equal(substring.total, 0, 'mid-token substring does not match (prefix only)');
    });

    QUnit.test('local fallback rejects metadata filters (indexed search required)', function (assert) {
        assert.expect(3);

        const base = {
            items: [{ uri: 'asset://cat', name: 'cat.png', mime: 'image/png' }],
            total: 1,
            page: 1,
            pageSize: 10
        };

        const result = contract.applyLocalSearchFallback(base, {
            query: '',
            metadata: { 'http://example/Language': 'http://example/Langja-JP' }
        });

        assert.equal(result.total, 0, 'metadata filters yield empty results');
        assert.equal(result.items.length, 0, 'no items pass through silently');
        assert.ok(result.metadataUnsupported, 'caller can detect unsupported metadata fallback');
    });

    QUnit.module('Resource Manager search', {
        beforeEach: function () {
            clearDom();
            advancedSearchEnabled = true;
            mockAdvancedSearchApis();
            mockBrowse();
        },
        afterEach: function () {
            clearDom();
        }
    });

    QUnit.test('native select event does not close the dialog', function (assert) {
        const ready = assert.async();
        assert.expect(4);
        const file = { file: 'asset://cat', type: 'image/png' };
        let closeCount = 0;

        const $launcher = $('#launcher');
        $launcher.on('close.resourcemgr', function () {
            closeCount += 1;
        });

        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            const started = Date.now();
            (function poll() {
                if ($modal.hasClass('opened')) {
                    $modal.find('.asset-search-input')[0].dispatchEvent(new Event('select', { bubbles: true }));

                    assert.ok($modal.hasClass('opened'), 'dialog stays open after a native select event');
                    assert.notEqual($modal.css('display'), 'none', 'dialog is still displayed');
                    assert.equal(closeCount, 0, 'close.resourcemgr is not fired by a native select event');

                    $modal.trigger('select.resourcemgr', [[file]]);

                    assert.equal(closeCount, 1, 'a real asset pick still fires close.resourcemgr');
                    ready();
                    return;
                }
                if (Date.now() - started > 2000) {
                    assert.ok(false, 'dialog did not open within 2000ms');
                    ready();
                    return;
                }
                window.setTimeout(poll, 20);
            })();
        });

        createManager({ open: true, initialPath: '/images' });
    });

    QUnit.test('split browse requests tree and list parts', function (assert) {
        const ready = assert.async();
        assert.expect(3);
        const parts = [];

        $.mockjax.clear();
        mockAdvancedSearchApis();
        $.mockjax({
            url: browseUrl,
            dataType: 'json',
            response: function (settings) {
                if (settings.data && settings.data.part) {
                    parts.push(settings.data.part);
                }
                respondSplitBrowse.call(this, settings);
            }
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            window.setTimeout(function () {
                assert.ok(parts.indexOf('tree') >= 0, 'initial load requests tree part');
                assert.ok(parts.indexOf('list') >= 0, 'initial load requests list part');
                assert.ok(parts.length >= 2, 'split browse uses separate requests');
                ready();
            }, 200);
        });

        createManager({ open: true, initialPath: '/images' });
    });

    QUnit.test('preview download link uses file url not download permission flag', function (assert) {
        const ready = assert.async();
        assert.expect(4);

        mockSearch(function () {
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');

            whenTableRows($modal, function () {
                const $row = $modal.find('.files-list tr[data-file="asset://cat"]');
                $row.trigger('click');

                const $link = $modal.find('.file-preview .prop-url a.download');
                const href = $link.attr('href') || '';

                assert.notEqual(href, 'true', 'href is not boolean permission flag');
                assert.ok(href.indexOf(downloadUrl) === 0, 'href points at download endpoint');
                assert.ok(href.indexOf('svgzsupport=true') >= 0, 'download url includes svgzsupport');
                assert.ok(href.indexOf(encodeURIComponent('asset://cat')) >= 0, 'href includes asset path');
                ready();
            });
        });

        createManager({
            open: true,
            initialPath: '/images',
            initialSelection: 'asset://cat'
        });
    });

    QUnit.test('browse-only mode hides search controls without searchUrl', function (assert) {
        const ready = assert.async();
        assert.expect(2);

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            assert.equal($modal.length, 1, 'modal is created');
            assert.equal($modal.find('.asset-search:not([hidden])').length, 0, 'search UI stays hidden');
            ready();
        });

        $launcher.resourcemgr({
            params: { uri: 'http://myUri', lang: 'en-US' },
            open: false,
            browseUrl: browseUrl,
            downloadUrl: downloadUrl,
            pathParam: 'path',
            root: 'local',
            path: '/',
            appendContainer: '#outside-container .tao-scope'
        });
    });

    QUnit.test('search context renders service results without client filtering', function (assert) {
        const ready = assert.async();
        assert.expect(8);
        let finished = false;

        mockSearch(function () {
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            const $input = $modal.find('.asset-search-input');

            assert.equal($modal.find('.asset-search:not([hidden])').length, 1, 'search UI is visible');
            assert.ok($input.length === 1, 'search input exists');

            $modal.on('searchresults.resourcemgr', function (e, result) {
                if (finished) {
                    return;
                }
                finished = true;
                assert.equal(result.items.length, 2, 'service results are kept as-is');
                assert.equal($modal.find('.files-list tr').length, 2, 'result rows are rendered');
                assert.ok($modal.find('.files-list tr .meta.location').length > 0, 'location column is shown');
                assert.equal(
                    $modal.find('.files-list tr[data-file="asset://cat"] .meta.updated').text(),
                    '2026-08-01 10:00',
                    'updatedAt is formatted as UTC YYYY-MM-DD HH:mm'
                );
                assert.equal(
                    $modal.find('.files-list tr[data-file="asset://cat"] .meta.location').text(),
                    '/images',
                    'location shows catalog path'
                );
                assert.ok(
                    !$modal.find('.files-wrapper').hasClass('is-files-loading'),
                    'files list loading overlay is cleared after search'
                );
                ready();
            });

            runSearchFromUi($modal, 'cat');
        });

        createManager({
            initialPath: '/images',
            initialSelection: 'asset://cat'
        });
    });

    QUnit.test('non-local root shows initial files list loading while browsing', function (assert) {
        const ready = assert.async();
        assert.expect(3);
        const loadingEvents = [];

        $('#outside-container').on('filesloading.resourcemgr', function (e, loading) {
            loadingEvents.push(!!loading);
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');

            whenTableRows($modal, function () {
                assert.ok(loadingEvents.indexOf(true) >= 0, 'initial browse requests files list loading');
                assert.ok(loadingEvents.indexOf(false) >= 0, 'initial browse clears files list loading');
                assert.ok(
                    !$modal.find('.files-wrapper').hasClass('is-files-loading'),
                    'files list loading class is removed after browse'
                );
                $('#outside-container').off('filesloading.resourcemgr');
                ready();
            });
        });

        createManager({
            open: true,
            root: 'taomedia',
            path: 'taomedia://mediamanager/Media'
        });
    });

    QUnit.test('search hides subfolders scope hint when includesSubfolders is false', function (assert) {
        const ready = assert.async();
        assert.expect(2);
        let finished = false;

        mockSearch(function () {
            return {
                data: Object.assign({}, fixtures.searchResults.data, { includesSubfolders: false })
            };
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');

            $modal.on('searchresults.resourcemgr', function () {
                if (finished) {
                    return;
                }
                finished = true;
                assert.ok(
                    $modal.find('.asset-search-scope-subfolders').hasClass('hidden'),
                    'subfolders hint stays hidden when search excludes subfolders'
                );
                assert.ok(
                    !$modal.find('.files-wrapper').hasClass('is-files-loading'),
                    'files list loading overlay is cleared after scoped search'
                );
                ready();
            });

            runSearchFromUi($modal, 'cat');
        });

        createManager({
            initialPath: '/images',
            initialSelection: 'asset://cat'
        });
    });

    QUnit.test('browse-shaped searchUrl response is filtered locally by query only', function (assert) {
        const ready = assert.async();
        assert.expect(4);
        let finished = false;

        mockSearch(function () {
            return fixtures.searchBrowseFallback;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');

            $modal.on('searchresults.resourcemgr', function (e, result) {
                if (finished) {
                    return;
                }
                finished = true;
                assert.equal(result.total, 1, 'query filters browse children');
                assert.equal(result.items.length, 1, 'one matching asset remains');
                assert.equal(result.items[0].name, 'beep.mp3', 'matched asset by query text');
                assert.equal($modal.find('.files-list tr').length, 1, 'one result row is rendered');
                ready();
            });

            runSearchFromUi($modal, 'beep.mp3');
        });

        createManager({ browseSearchFallback: true });
    });

    QUnit.test('currentAsset resolve opens parent folder and preselects when selectable', function (assert) {
        const ready = assert.async();
        assert.expect(2);

        $.mockjax.clear();
        mockAdvancedSearchApis();
        mockBrowseWithCurrentAssetResolve(function () {
            return {
                data: {
                    parentPath: '/images',
                    currentAsset: {
                        uri: 'asset://cat',
                        label: 'cat.png',
                        name: 'cat.png',
                        mime: 'image/png',
                        location: '/images'
                    }
                }
            };
        });
        mockSearch(function () {
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            whenTableRows($modal, function () {
                assert.equal(
                    $modal.find('.files-list tr[data-file="asset://cat"]').length,
                    1,
                    'current asset row is present'
                );
                assert.ok(
                    $modal.find('.files-list tr[data-file="asset://cat"]').hasClass('active'),
                    'current asset is preselected'
                );
                ready();
            });
        });

        createManager({
            currentAsset: 'asset://cat'
        });
    });

    QUnit.test('remote currentAsset context is not overwritten by the local root response', function (assert) {
        const ready = assert.async();
        assert.expect(14);

        const mediaSourcesUrl = '/mock/resourcemgr/media-sources';
        const localRootPath = '/';
        const remoteRootPath = 'taomedia://mediamanager/';
        const media2Path = `${remoteRootPath}media2`;
        const remoteFolderPath = `${media2Path}/batch-003`;
        const preservedChildPath = `${media2Path}/batch-002/already-loaded`;
        const assetUri = `${remoteFolderPath}/Untitled.png`;
        const asset = {
            uri: assetUri,
            label: 'Untitled.png',
            name: 'Untitled.png',
            mime: 'image/png',
            size: 512,
            location: remoteFolderPath,
            permissions: ['READ', 'PREVIEW', 'DOWNLOAD']
        };
        const otherAsset = Object.assign({}, asset, {
            uri: `${remoteFolderPath}/other.png`
        });
        const batchPaths = Array.from({ length: 8 }, function (value, index) {
            return `${media2Path}/batch-${String(index + 1).padStart(3, '0')}`;
        });
        const localRoot = {
            data: {
                path: localRootPath,
                label: '10731 bis',
                childrenLimit: 10,
                total: 0,
                permissions: ['READ', 'WRITE', 'UPLOAD'],
                children: []
            }
        };
        const remoteRoot = {
            data: {
                path: remoteRootPath,
                label: 'Assets',
                childrenLimit: 10,
                total: 1,
                permissions: ['READ', 'WRITE', 'UPLOAD'],
                children: [
                    {
                        path: media2Path,
                        label: 'media2',
                        childrenLimit: 10,
                        total: batchPaths.length,
                        permissions: ['READ', 'WRITE', 'UPLOAD'],
                        children: [
                            {
                                path: `${media2Path}/batch-002`,
                                label: 'stale batch-002',
                                childrenLimit: 10,
                                total: 1,
                                permissions: ['READ', 'WRITE', 'UPLOAD'],
                                children: [
                                    {
                                        path: preservedChildPath,
                                        label: 'already-loaded',
                                        childrenLimit: 10,
                                        total: 0,
                                        permissions: {
                                            read: true,
                                            write: true,
                                            preview: true,
                                            download: true,
                                            upload: true,
                                            delete: true
                                        },
                                        children: []
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        };
        const media2 = {
            data: {
                path: media2Path,
                label: 'media2',
                childrenLimit: 10,
                total: batchPaths.length,
                permissions: ['READ', 'WRITE', 'UPLOAD'],
                children: batchPaths.map(function (path) {
                    return {
                        path: path,
                        label: path.slice(media2Path.length + 1),
                        childrenLimit: 10,
                        total: path === remoteFolderPath ? 2 : 0,
                        permissions: ['READ', 'WRITE', 'UPLOAD'],
                        children: []
                    };
                })
            }
        };
        const remoteFolder = {
            data: {
                path: remoteFolderPath,
                label: 'batch-003',
                parentFolderPath: media2Path,
                childrenLimit: 10,
                total: 2,
                permissions: ['READ', 'WRITE', 'UPLOAD'],
                children: [otherAsset, asset]
            }
        };
        let remoteRootResponseReceived = false;
        let earlyRemoteFolderTreeRequests = 0;
        const rootResponseOrder = [];
        let safety;
        let finishTimer;
        let completed = false;

        function requestParam(settings, name) {
            const data = settings.data;
            if (data && typeof data === 'object') {
                return data[name];
            }
            const serialized = typeof data === 'string' ? data : String(settings.url || '').split('?')[1] || '';
            const entry = serialized.split('&').find(function (part) {
                return decodeURIComponent(part.split('=')[0].replace(/\+/g, ' ')) === name;
            });
            return entry
                ? decodeURIComponent(entry.slice(entry.indexOf('=') + 1).replace(/\+/g, ' '))
                : null;
        }

        $.mockjax.clear();
        mockAdvancedSearchApis();

        $(document).on('ajaxComplete.resourcemgrContextRace', function (event, xhr, settings) {
            if (String(settings.url).indexOf(browseUrl) === -1) {
                return;
            }
            const path = requestParam(settings, 'path');
            if (requestParam(settings, 'part') !== 'tree') {
                return;
            }
            if (path === localRootPath) {
                rootResponseOrder.push('local');
            } else if (path === remoteRootPath) {
                rootResponseOrder.push('mediamanager');
            }
        });
        $(document).on('ajaxSend.resourcemgrContextRace', function (event, xhr, settings) {
            if (
                String(settings.url).indexOf(browseUrl) !== -1 &&
                requestParam(settings, 'path') === remoteFolderPath &&
                requestParam(settings, 'part') === 'tree' &&
                !remoteRootResponseReceived
            ) {
                earlyRemoteFolderTreeRequests++;
            }
        });

        $.mockjax({
            url: mediaSourcesUrl,
            dataType: 'json',
            responseText: [
                { root: 'local', path: localRootPath },
                { root: 'mediamanager', path: remoteRootPath }
            ]
        });
        $.mockjax({
            url: browseUrl,
            data: { currentAsset: assetUri },
            dataType: 'json',
            response: function () {
                this.responseText = {
                    data: {
                        parentPath: remoteFolderPath,
                        currentAsset: asset
                    }
                };
            }
        });
        $.mockjax({
            url: browseUrl,
            data: { path: localRootPath, part: 'tree' },
            dataType: 'json',
            responseTime: 1,
            response: function (settings) {
                respondSplitBrowse.call(this, settings, localRoot);
            }
        });
        $.mockjax({
            url: browseUrl,
            data: { path: localRootPath, part: 'list' },
            dataType: 'json',
            responseTime: 1,
            response: function (settings) {
                respondSplitBrowse.call(this, settings, localRoot);
            }
        });
        $.mockjax({
            url: browseUrl,
            data: { path: remoteRootPath, part: 'tree' },
            dataType: 'json',
            responseTime: 120,
            response: function (settings) {
                remoteRootResponseReceived = true;
                respondSplitBrowse.call(this, settings, remoteRoot);
            }
        });
        $.mockjax({
            url: browseUrl,
            data: { path: remoteRootPath, part: 'list' },
            dataType: 'json',
            responseTime: 1,
            response: function (settings) {
                respondSplitBrowse.call(this, settings, remoteRoot);
            }
        });
        $.mockjax({
            url: browseUrl,
            data: { path: media2Path, part: 'tree' },
            dataType: 'json',
            response: function (settings) {
                respondSplitBrowse.call(this, settings, media2);
            }
        });
        $.mockjax({
            url: browseUrl,
            data: { path: remoteFolderPath },
            dataType: 'json',
            responseTime: 250,
            response: function (settings) {
                respondSplitBrowse.call(this, settings, remoteFolder);
            }
        });
        $.mockjax({
            url: browseUrl,
            dataType: 'json',
            response: function () {
                this.responseText = { data: {} };
            }
        });

        const complete = function (timedOut) {
            if (completed) {
                return;
            }
            completed = true;
            window.clearTimeout(safety);
            window.clearTimeout(finishTimer);
            $(document).off('.resourcemgrContextRace');
            if (timedOut) {
                assert.ok(false, 'Resource Manager did not finish loading');
                ready();
                return;
            }

            const $modal = $('#outside-container .resourcemgr');
            const $media2Link = $modal.find('.folders a').filter(function () {
                return $(this).data('path') === media2Path;
            });
            const $targetFolder = $modal.find('.folders a').filter(function () {
                return $(this).data('path') === remoteFolderPath;
            });
            const $siblingFolder = $modal.find('.folders a').filter(function () {
                return $(this).data('path') === `${media2Path}/batch-002`;
            });
            const $assetRow = $modal.find('.files-list tr').filter(function () {
                return $(this).attr('data-file') === assetUri;
            });

            assert.deepEqual(
                rootResponseOrder,
                ['local', 'mediamanager'],
                'the local root response arrives before the remote root response'
            );
            assert.equal(
                earlyRemoteFolderTreeRequests,
                0,
                'the remote folder is not requested before the remote root tree loads'
            );
            assert.equal($media2Link.length, 1, 'the media2 class is visible');
            assert.equal($media2Link.hasClass('opened'), true, 'the media2 class is expanded');
            assert.equal($targetFolder.length, 1, 'the current batch folder is visible');
            assert.equal($targetFolder.parent('li').hasClass('active'), true, 'the current batch is selected');
            assert.equal($siblingFolder.length, 1, 'sibling batches remain visible');
            assert.equal($siblingFolder.text().trim(), 'batch-002', 'matching folder metadata is refreshed');
            assert.ok(
                $siblingFolder.children('.tree-toggle').hasClass('icon-right'),
                'the refreshed sibling retains its loaded descendant'
            );
            assert.equal(
                $modal.find('.file-selector h1 > .title').text(),
                'batch-003',
                'the main list is showing the selected batch'
            );
            assert.equal($modal.find('.files-list tr').length, 2, 'the selected batch assets are listed');
            assert.equal($assetRow.length, 1, 'the remote asset remains in the file list');
            assert.equal($assetRow.hasClass('active'), true, 'the current image is selected');

            $siblingFolder.trigger('click');
            const started = Date.now();
            (function waitForPreservedChild() {
                const $preservedChild = $modal.find('.folders a').filter(function () {
                    return $(this).data('path') === preservedChildPath;
                });
                if ($preservedChild.length || Date.now() - started > 1000) {
                    assert.equal($preservedChild.length, 1, 'refreshing media2 preserves loaded descendants');
                    ready();
                    return;
                }
                window.setTimeout(waitForPreservedChild, 20);
            })();
        };

        safety = window.setTimeout(function () {
            complete(true);
        }, 3000);

        const $launcher = $('#launcher');
        $launcher.one('create.resourcemgr', function () {
            if (completed) {
                return;
            }
            finishTimer = window.setTimeout(function () {
                complete(false);
            }, 1200);
        });

        createManager({
            currentAsset: assetUri,
            mediaSourcesUrl: mediaSourcesUrl,
            open: true
        });
    });

    QUnit.test('currentAsset resolve uses a rendered ancestor when its refresh fails', function (assert) {
        const ready = assert.async();
        assert.expect(6);

        const targetPath = '/images/spring';
        const asset = {
            uri: 'asset://spring',
            label: 'spring.png',
            name: 'spring.png',
            mime: 'image/png',
            size: 256,
            location: targetPath,
            permissions: ['READ', 'PREVIEW', 'DOWNLOAD']
        };
        const targetBrowse = {
            data: {
                path: targetPath,
                label: 'Spring',
                parentFolderPath: '/images',
                childrenLimit: 10,
                total: 1,
                permissions: ['READ', 'WRITE', 'UPLOAD'],
                children: [asset]
            }
        };

        $.mockjax.clear();
        mockAdvancedSearchApis();
        $.mockjax({
            url: browseUrl,
            dataType: 'json',
            response: function (settings) {
                const requestData = settings.data || {};
                if (requestData.currentAsset) {
                    this.responseText = {
                        data: {
                            parentPath: targetPath,
                            currentAsset: asset
                        }
                    };
                    return;
                }
                if (requestData.path === targetPath) {
                    respondSplitBrowse.call(this, settings, targetBrowse);
                    return;
                }
                if (requestData.path === '/images' && requestData.part === 'tree') {
                    this.status = 500;
                    this.responseText = { success: false };
                    return;
                }
                respondSplitBrowse.call(this, settings);
            }
        });
        mockSearch(function () {
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const started = Date.now();
            const $modal = $('#outside-container .resourcemgr');
            (function waitForSelection() {
                const $ancestor = $modal.find('.folders a[data-path="/images"]');
                const $target = $modal.find('.folders a').filter(function () {
                    return $(this).data('path') === targetPath;
                });
                const $row = $modal.find('.files-list tr[data-file="asset://spring"]');
                if (($target.parent('li').hasClass('active') && $row.hasClass('active')) || Date.now() - started > 2000) {
                    assert.equal($ancestor.length, 1, 'rendered parent remains in the tree');
                    assert.equal($target.length, 1, 'target folder is attached under the rendered parent');
                    assert.equal(
                        $target.closest('ul').parent('li').children('a').data('path'),
                        '/images',
                        'target folder is attached to its existing ancestor'
                    );
                    assert.ok($target.parent('li').hasClass('active'), 'target folder is selected');
                    assert.equal($row.length, 1, 'target asset is shown in the folder');
                    assert.ok($row.hasClass('active'), 'target asset is selected');
                    ready();
                    return;
                }
                window.setTimeout(waitForSelection, 20);
            })();
        });

        createManager({ currentAsset: asset.uri });
    });

    QUnit.test('currentAsset resolve reveals a deep parent folder chain and preselects asset', function (assert) {
        const ready = assert.async();
        assert.expect(6);

        const deepPath = '/images/2026/spring';
        const siblingPath = '/images/2026/autumn';
        const deepAsset = {
            uri: 'asset://spring',
            name: 'spring.png',
            mime: 'image/png',
            size: 256,
            location: deepPath,
            updatedAt: '2026-09-01T10:00:00Z',
            permissions: ['READ', 'DOWNLOAD']
        };
        const deepBrowse = {
            data: {
                path: deepPath,
                label: 'Spring',
                parentFolderPath: '/images/2026',
                childrenLimit: 10,
                total: 1,
                permissions: ['READ', 'WRITE', 'UPLOAD'],
                children: [deepAsset]
            }
        };
        const seasonBrowse = {
            data: {
                path: '/images/2026',
                label: '2026',
                parentFolderPath: '/images',
                childrenLimit: 10,
                total: 1,
                permissions: ['READ', 'WRITE', 'UPLOAD'],
                children: [
                    {
                        path: deepPath,
                        label: 'Spring',
                        childrenLimit: 10,
                        total: 1,
                        permissions: ['READ', 'WRITE', 'UPLOAD'],
                        children: []
                    },
                    {
                        path: siblingPath,
                        label: 'Autumn',
                        childrenLimit: 10,
                        total: 0,
                        permissions: ['READ', 'WRITE', 'UPLOAD'],
                        children: []
                    }
                ]
            }
        };

        $.mockjax.clear();
        mockAdvancedSearchApis();
        $.mockjax({
            url: browseUrl,
            dataType: 'json',
            response: function (settings) {
                const path = settings.data && settings.data.path;
                if (settings.data && settings.data.currentAsset) {
                    this.responseText = {
                        data: {
                            parentPath: deepPath,
                            currentAsset: {
                                uri: 'asset://spring',
                                label: 'spring.png',
                                name: 'spring.png',
                                mime: 'image/png',
                                location: deepPath
                            }
                        }
                    };
                    return;
                }
                if (path === deepPath) {
                    respondSplitBrowse.call(this, settings, deepBrowse);
                    return;
                }
                if (path === '/images/2026') {
                    respondSplitBrowse.call(this, settings, seasonBrowse);
                    return;
                }
                respondSplitBrowse.call(this, settings);
            }
        });
        mockSearch(function () {
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            whenTableRows($modal, function () {
                const $target = $modal.find('.folders a').filter(function () {
                    return $(this).data('path') === deepPath;
                });
                assert.equal(
                    $modal.find('.folders a[data-path="/images/2026"]').length,
                    1,
                    'missing ancestor is mounted in the tree'
                );
                assert.equal(
                    $modal.find(`.folders a[data-path="${siblingPath}"]`).length,
                    1,
                    'sibling class remains visible under the expanded ancestor'
                );
                assert.equal($target.length, 1, 'deep target folder is revealed in the tree');
                assert.ok($target.parent('li').hasClass('active'), 'deep target folder is marked active');
                const $row = $modal.find('.files-list tr[data-file="asset://spring"]');
                assert.equal($row.length, 1, 'deep folder asset list is published');
                assert.ok($row.hasClass('active'), 'current asset is preselected');
                ready();
            });
        });

        createManager({
            currentAsset: 'asset://spring'
        });
    });

    QUnit.test('currentAsset resolve opens parent without selection when unavailable', function (assert) {
        const ready = assert.async();
        assert.expect(2);

        $.mockjax.clear();
        mockAdvancedSearchApis();
        mockBrowseWithCurrentAssetResolve(function () {
            return {
                data: { parentPath: '/images', currentAsset: null }
            };
        });
        mockSearch(function () {
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            whenTableRows($modal, function () {
                assert.equal(
                    $modal.find('.files-list tr.active[data-file]').length,
                    0,
                    'no row is preselected when currentAsset cannot be resolved'
                );
                assert.equal(
                    $modal.find('.files-list tr[data-file="asset://cat"]').length,
                    1,
                    'parent folder contents still render'
                );
                ready();
            });
        });

        createManager({
            currentAsset: 'asset://missing'
        });
    });

    QUnit.test('reopen with currentAsset preselects after create without context', function (assert) {
        const ready = assert.async();
        assert.expect(2);

        $.mockjax.clear();
        mockAdvancedSearchApis();
        mockBrowseWithCurrentAssetResolve(function () {
            return {
                data: {
                    parentPath: '/images',
                    currentAsset: {
                        uri: 'asset://cat',
                        label: 'cat.png',
                        name: 'cat.png',
                        mime: 'image/png',
                        location: '/images'
                    }
                }
            };
        });
        mockSearch(function () {
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.one('create.resourcemgr', function () {
            window.setTimeout(function () {
                $launcher.resourcemgr({
                    currentAsset: 'asset://cat',
                    browseUrl: browseUrl,
                    searchUrl: searchUrl,
                    downloadUrl: downloadUrl,
                    pathParam: 'path',
                    open: true
                });

                const $modal = $('#outside-container .resourcemgr');
                whenTableRows($modal, function () {
                    const started = Date.now();
                    (function pollActive() {
                        const $cat = $modal.find('.files-list tr[data-file="asset://cat"]');
                        if ($cat.length && $cat.hasClass('active')) {
                            assert.equal($cat.length, 1, 'parent folder shows current asset after reopen');
                            assert.ok($cat.hasClass('active'), 'current asset is preselected on reopen');
                            ready();
                            return;
                        }
                        if (Date.now() - started > 5000) {
                            assert.equal($cat.length, 1, 'parent folder shows current asset after reopen');
                            assert.ok($cat.hasClass('active'), 'current asset is preselected on reopen');
                            ready();
                            return;
                        }
                        window.setTimeout(pollActive, 20);
                    })();
                });
            }, 50);
        });

        createManager({ open: false });
    });

    QUnit.test('currentAsset resolve AJAX fail shows warning and skips preselect', function (assert) {
        const ready = assert.async();
        assert.expect(3);
        const safety = window.setTimeout(function () {
            assert.ok(false, 'timed out waiting for resolve failure handling');
            ready();
        }, 4000);

        $.mockjax.clear();
        mockAdvancedSearchApis();
        mockBrowseWithCurrentAssetResolve(function () {
            this.status = 500;
            this.responseText = { success: false };
        });
        mockSearch(function () {
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const stored = $launcher.data('ui.resourcemgr');
            assert.notOk(stored.initialSelection, 'resolve failure clears initialSelection');

            window.setTimeout(function () {
                window.clearTimeout(safety);
                assert.equal(
                    $('#outside-container .resourcemgr .files-list tr.active[data-file]').length,
                    0,
                    'no row is preselected after resolve failure'
                );
                assert.ok(
                    $('#outside-container .resourcemgr .feedback').length > 0,
                    'resolve failure surfaces warning feedback'
                );
                ready();
            }, 50);
        });

        createManager({
            currentAsset: 'asset://missing'
        });
    });

    QUnit.test('superseded currentAsset resolve keeps the latest selection', function (assert) {
        const ready = assert.async();
        assert.expect(2);
        let resolveSeq = 0;

        $.mockjax.clear();
        mockAdvancedSearchApis();
        mockBrowseWithCurrentAssetResolve(function () {
            resolveSeq += 1;
            const seq = resolveSeq;
            if (seq === 1) {
                this.responseTime = 250;
            }
            const uri = seq === 1 ? 'asset://dog' : 'asset://cat';
            return {
                data: {
                    parentPath: '/images',
                    currentAsset: {
                        uri: uri,
                        label: uri.replace('asset://', ''),
                        name: uri.replace('asset://', ''),
                        mime: 'image/png',
                        location: '/images'
                    }
                }
            };
        });
        mockSearch(function () {
            return fixtures.searchResults;
        });

        createManager({
            currentAsset: 'asset://dog',
            open: false
        });

        const $launcher = $('#launcher');
        window.setTimeout(function () {
            $launcher.resourcemgr({
                currentAsset: 'asset://cat',
                browseUrl: browseUrl,
                searchUrl: searchUrl,
                downloadUrl: downloadUrl,
                pathParam: 'path',
                open: false
            });
        }, 50);

        window.setTimeout(function () {
            const stored = $launcher.data('ui.resourcemgr');
            assert.equal(stored.initialSelection, 'asset://cat', 'latest resolve wins over stale in-flight resolve');
            assert.ok(stored.contextToken >= 2, 'reopen bumps context token');
            ready();
        }, 1500);
    });

    QUnit.test('empty and error search states are recoverable', function (assert) {
        const ready = assert.async();
        assert.expect(7);
        let step = 0;

        mockSearch(function () {
            return fixtures.searchEmpty;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');

            $modal.on('searchresults.resourcemgr', function (e, result) {
                step += 1;
                if (step === 1) {
                    assert.equal(result.total, 0, 'empty success payload');
                    assert.ok(
                        /No assets match your search/i.test(String($modal.find('.empty').text())),
                        'empty message is shown in the table area'
                    );
                    assert.equal(
                        $modal.find('.files-wrapper').css('display'),
                        'none',
                        'table is hidden when empty'
                    );
                    assert.notEqual(
                        $modal.find('.empty').css('display'),
                        'none',
                        'No files placeholder is shown'
                    );

                    $.mockjax.clear();
                    mockAdvancedSearchApis();
                    mockBrowse();
                    $.mockjax({
                        url: searchUrl,
                        status: 500,
                        statusText: 'error',
                        responseText: 'error'
                    });
                    runSearchFromUi($modal, 'boom');
                    return;
                }

                assert.ok(result.error, 'error flag is set');
                assert.equal($modal.find('.asset-search-error:not([hidden])').length, 1, 'error UI is visible');
                assert.equal(
                    $modal.find('.empty').css('display'),
                    'none',
                    'empty placeholder stays hidden on error'
                );
                ready();
            });

            runSearchFromUi($modal, 'missing');
        });

        createManager();
    });

    QUnit.test('Search button stays disabled until query has at least 3 characters', function (assert) {
        const ready = assert.async();
        assert.expect(2);

        mockSearch(function () {
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            const $input = $modal.find('.asset-search-input');
            const $submit = $modal.find('.asset-search-submit');

            $input.val('ab').trigger('input');
            assert.ok($submit.prop('disabled'), 'two characters keep Search disabled');
            $input.val('abc').trigger('input');
            assert.ok(!$submit.prop('disabled'), 'three characters enable Search');
            ready();
        });

        createManager();
    });

    QUnit.test('typing a value into a text metadata filter enables Search', function (assert) {
        const ready = assert.async();
        const safety = window.setTimeout(function () {
            assert.ok(false, 'timed out waiting for metadata filter');
            ready();
        }, 5000);
        const $launcher = $('#launcher');

        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            const started = Date.now();
            let error = null;

            (function waitForCriteria() {
                const $option = $modal.find(
                    '.add-criteria-container select option[value="inBothTextParentUri"]'
                );
                if (!$option.length) {
                    if (Date.now() - started < 3000) {
                        window.setTimeout(waitForCriteria, 20);
                    } else {
                        assert.ok(false, 'timed out waiting for criteria options');
                        window.clearTimeout(safety);
                        ready();
                    }
                    return;
                }

                try {
                    $modal
                        .find('.add-criteria-container select')
                        .select2('val', 'inBothTextParentUri')
                        .trigger('change');
                } catch (e) {
                    error = e;
                }
                assert.notOk(error, `adding a text filter does not throw${error ? `: ${error.message}` : ''}`);

                const $criterion = $modal.find(
                    '.advanced-criteria-container .filter-container[data-type="text"]'
                );
                assert.equal($criterion.length, 1, 'text metadata filter is rendered');

                error = null;
                try {
                    $criterion.find('input').val('sample').trigger('input');
                } catch (e) {
                    error = e;
                }
                assert.notOk(error, `typing a filter value does not throw${error ? `: ${error.message}` : ''}`);
                assert.ok(
                    !$modal.find('.asset-search-submit').prop('disabled'),
                    'typing a filter value enables Search'
                );

                window.clearTimeout(safety);
                ready();
            })();
        });

        createManager();
    });

    QUnit.test('Search button sends query and Clear all returns to browse', function (assert) {
        const ready = assert.async();
        assert.expect(7);
        let searchCalls = 0;
        const safety = window.setTimeout(function () {
            assert.ok(false, 'timed out waiting for Search/Clear flow');
            ready();
        }, 5000);

        mockSearch(function (settings) {
            searchCalls += 1;
            assert.equal(settings.data.query, 'planet', 'Search button posts the typed query');
            return fixtures.searchResults;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            const $input = $modal.find('.asset-search-input');

            $modal.one('searchresults.resourcemgr', function () {
                assert.equal(searchCalls, 1, 'one search request was made');
                assert.ok($modal.find('.file-selector').hasClass('search-mode'), 'search mode is active');

                $modal.one('searchclear.resourcemgr', function () {
                    window.clearTimeout(safety);
                    assert.ok(!$modal.find('.file-selector').hasClass('search-mode'), 'Clear all exits search mode');
                    ready();
                });

                $modal.find('.asset-search-clear').trigger('click');
            });

            // Typing alone must not search (no debounce trigger)
            $input.val('planet').trigger('input');
            assert.equal(searchCalls, 0, 'input does not trigger search without Search click');
            assert.ok(!$modal.find('.asset-search-submit').prop('disabled'), 'Search enables after params change');
            assert.ok(
                !$modal.find('.asset-search-clear').is('[hidden]') &&
                    !$modal.find('.asset-search-clear').hasClass('hidden'),
                'Clear all appears after params change'
            );
            $modal.find('.asset-search-submit').trigger('click');
        });

        createManager();
    });

    QUnit.test('browseSearchFallback disabled yields empty results for browse-shaped payload', function (assert) {
        const ready = assert.async();
        assert.expect(3);

        mockSearch(function () {
            return fixtures.searchBrowseFallback;
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');

            $modal.one('searchresults.resourcemgr', function (e, result) {
                assert.equal(result.items.length, 0, 'browse-shaped payload is not filtered locally');
                assert.equal($modal.find('.files-list tr').length, 0, 'no rows are rendered');

                window.setTimeout(function () {
                    assert.ok(
                        /unavailable|No assets match/i.test($modal.find('.empty').text()),
                        'empty endpoint message is shown in the table area'
                    );
                    ready();
                }, 0);
            });

            runSearchFromUi($modal, 'beep');
        });

        createManager({ browseSearchFallback: false });
    });

    QUnit.module('Resource Manager upload', {
        beforeEach: function () {
            clearDom();
            advancedSearchEnabled = true;
            mockAdvancedSearchApis();
        },
        afterEach: clearDom
    });

    QUnit.test('filenew refetches folder listing so uploaded assets appear', function (assert) {
        const ready = assert.async();
        assert.expect(3);
        let imagesBrowseLoads = 0;

        $.mockjax({
            url: browseUrl,
            dataType: 'json',
            response: function (settings) {
                const path = settings.data && settings.data.path;
                if (path === '/images') {
                    imagesBrowseLoads += 1;
                    const combined =
                        imagesBrowseLoads >= 2
                            ? {
                                data: {
                                    path: '/images',
                                    label: 'Images',
                                    childrenLimit: 10,
                                    total: 2,
                                    permissions: ['READ', 'WRITE', 'UPLOAD'],
                                    children: fixtures.browseImages.data.children.concat([
                                        {
                                            uri: 'asset://new-upload',
                                            name: 'new-upload.png',
                                            mime: 'image/png',
                                            size: 100,
                                            location: '/images',
                                            updatedAt: '2026-09-01T10:00:00Z',
                                            permissions: ['READ', 'DOWNLOAD']
                                        }
                                    ])
                                }
                            }
                            : fixtures.browseImages;
                    respondSplitBrowse.call(this, settings, combined);
                    return;
                }
                respondSplitBrowse.call(this, settings);
            }
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            const $target = $launcher.data('ui.resourcemgr').$target;

            whenTableRows($modal, function () {
                assert.equal($modal.find('.files-list tr').length, 1, 'initial folder page has one asset');

                const loadsBeforeUpload = imagesBrowseLoads;
                $target.trigger('filenew.resourcemgr', [
                    {
                        uri: 'asset://new-upload',
                        name: 'new-upload.png',
                        mime: 'image/png'
                    },
                    '/images'
                ]);

                const started = Date.now();
                (function poll() {
                    const rowCount = $modal.find('.files-list tr').length;
                    if (rowCount >= 2 && imagesBrowseLoads > loadsBeforeUpload) {
                        assert.ok(imagesBrowseLoads > loadsBeforeUpload, 'browse is called again after upload');
                        assert.equal(rowCount, 2, 'refetched listing includes the uploaded asset');
                        ready();
                        return;
                    }
                    if (Date.now() - started > 3000) {
                        assert.ok(
                            imagesBrowseLoads > loadsBeforeUpload,
                            'browse is called again after upload'
                        );
                        assert.equal(rowCount, 2, 'refetched listing includes the uploaded asset');
                        ready();
                        return;
                    }
                    window.setTimeout(poll, 30);
                })();
            });
        });

        createManager({
            open: true,
            initialPath: '/images'
        });
    });

    QUnit.test('filedelete refetches folder listing without duplicate rows', function (assert) {
        const ready = assert.async();
        assert.expect(3);
        let imagesBrowseLoads = 0;
        const twoFilesPayload = {
            data: {
                path: '/images',
                label: 'Images',
                childrenLimit: 10,
                total: 2,
                permissions: ['READ', 'WRITE', 'UPLOAD', 'DELETE'],
                children: [
                    fixtures.browseImages.data.children[0],
                    {
                        uri: 'asset://dog',
                        name: 'dog.png',
                        mime: 'image/png',
                        size: 512,
                        location: '/images',
                        updatedAt: '2026-08-02T10:00:00Z',
                        permissions: ['READ', 'DOWNLOAD', 'DELETE']
                    }
                ]
            }
        };

        $.mockjax({
            url: browseUrl,
            dataType: 'json',
            response: function (settings) {
                const path = settings.data && settings.data.path;
                if (path === '/images') {
                    imagesBrowseLoads += 1;
                    const combined = imagesBrowseLoads >= 2 ? fixtures.browseImages : twoFilesPayload;
                    respondSplitBrowse.call(this, settings, combined);
                    return;
                }
                respondSplitBrowse.call(this, settings);
            }
        });

        const $launcher = $('#launcher');
        $launcher.on('create.resourcemgr', function () {
            const $modal = $('#outside-container .resourcemgr');
            const $target = $launcher.data('ui.resourcemgr').$target;

            whenTableRows($modal, function () {
                assert.equal($modal.find('.files-list tr').length, 2, 'initial folder page has two assets');

                const loadsBeforeDelete = imagesBrowseLoads;
                $target.trigger('filedelete.resourcemgr', ['asset://dog']);

                const started = Date.now();
                (function poll() {
                    const $rows = $modal.find('.files-list tr');
                    const uris = $rows
                        .map(function () {
                            return $(this).data('file');
                        })
                        .get();
                    const uniqueUriCount = uris.filter(function (uri, index) {
                        return uris.indexOf(uri) === index;
                    }).length;

                    if ($rows.length === 1 && imagesBrowseLoads > loadsBeforeDelete) {
                        assert.ok(imagesBrowseLoads > loadsBeforeDelete, 'browse is called again after delete');
                        assert.equal(uniqueUriCount, 1, 'remaining row is not duplicated');
                        ready();
                        return;
                    }
                    if (Date.now() - started > 3000) {
                        assert.ok(imagesBrowseLoads > loadsBeforeDelete, 'browse is called again after delete');
                        assert.equal(uniqueUriCount, $rows.length, 'remaining rows are not duplicated');
                        ready();
                        return;
                    }
                    window.setTimeout(poll, 30);
                })();
            });
        });

        createManager({
            open: true,
            initialPath: '/images'
        });
    });

    QUnit.module('Destroy', {
        beforeEach: clearDom,
        afterEach: clearDom
    });

    QUnit.test('ResourceManager destroy', function (assert) {
        const ready = assert.async();
        assert.expect(1);
        const $launcher = $('#launcher');

        $launcher.on('open.resourcemgr', function () {
            $launcher.resourcemgr('destroy');
        });
        $launcher.on('destroy.resourcemgr', function () {
            assert.ok(true, 'resource manager is destoyed');
            ready();
        });

        $launcher.resourcemgr({
            params: {
                filters: 'image/gif,audio/mpeg',
                uri: 'http://myUri',
                lang: 'en-US'
            },
            open: true
        });
    });
});
