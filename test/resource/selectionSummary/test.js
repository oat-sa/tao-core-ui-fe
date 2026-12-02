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
 * Foundation, Inc., 51 Franklin Street, Fifth Floor, Boston, MA  02110-1301, USA.
 *
 * Copyright (c) 2026 (original work) Open Assessment Technologies SA ;
 */

/**
 * Test the ui/resource/selectionSummary module
 */
define(['jquery', 'ui/resource/selectionSummary'], function($, selectionSummaryFactory) {
    'use strict';

    var itemsMock = [
        {
            uri: 'item-1',
            label: 'Item 1',
            type: 'instance',
            classLabel: 'Class A'
        },
        {
            uri: 'item-2',
            label: 'Item 2'
        },
        {
            uri: 'class-1',
            label: 'Class 1',
            type: 'class'
        },
        {
            uri: 'item-3',
            label: 'Item 3',
            type: 'instance',
            icon: 'test-taker'
        },
        null,
        {
            uri: 'item-4',
            label: 'Item 4',
            type: 'unknown'
        }
    ];

    QUnit.module('API');

    QUnit.test('module', function(assert) {
        assert.expect(3);

        assert.equal(
            typeof selectionSummaryFactory,
            'function',
            'The selectionSummaryFactory module exposes a function'
        );
        assert.equal(
            typeof selectionSummaryFactory(),
            'object',
            'The selectionSummaryFactory produces an object'
        );
        assert.notStrictEqual(
            selectionSummaryFactory(),
            selectionSummaryFactory(),
            'The selectionSummaryFactory provides a different object on each call'
        );
    });

    QUnit.cases
        .init([
            { title: 'init' },
            { title: 'destroy' },
            { title: 'render' },
            { title: 'show' },
            { title: 'hide' },
            { title: 'enable' },
            { title: 'disable' },
            { title: 'is' },
            { title: 'setState' },
            { title: 'getContainer' },
            { title: 'getElement' },
            { title: 'getTemplate' },
            { title: 'setTemplate' }
        ])
        .test('Component API ', function(data, assert) {
            var instance = selectionSummaryFactory();
            assert.equal(
                typeof instance[data.title],
                'function',
                `The selectionSummary exposes the component method "${data.title}"`
            );
        });

    QUnit.cases
        .init([{ title: 'on' }, { title: 'off' }, { title: 'trigger' }, { title: 'before' }, { title: 'after' }])
        .test('Eventifier API ', function(data, assert) {
            var instance = selectionSummaryFactory();
            assert.equal(
                typeof instance[data.title],
                'function',
                `The selectionSummary exposes the eventifier method "${data.title}"`
            );
        });

    QUnit.cases
        .init([{ title: 'setData' }, { title: 'update' }])
        .test('Instance API ', function(data, assert) {
            var instance = selectionSummaryFactory();
            assert.equal(
                typeof instance[data.title],
                'function',
                `The selectionSummary exposes the method "${data.title}"`
            );
        });

    QUnit.module('Behavior');

    QUnit.test('empty rendering', function(assert) {
        var ready = assert.async();
        var $container = $('#qunit-fixture');
        var rendered = false;

        assert.expect(5);

        assert.equal($('.resource-selection-summary', $container).length, 0, 'No summary in the container');

        selectionSummaryFactory($container).on('render', function() {
            var $element;

            if (rendered) {
                return;
            }
            rendered = true;

            $element = this.getElement();

            assert.equal(
                $('.resource-selection-summary', $container).length,
                1,
                'The component has been inserted'
            );
            assert.equal(
                $('.resource-selection-summary', $container)[0],
                $element[0],
                'The component element is correct'
            );
            assert.ok($element.hasClass('hidden'), 'The summary is hidden when there is no selection');
            assert.equal($('.selection-summary-list li', $element).length, 0, 'No item is rendered');

            this.destroy();
            ready();
        });
    });

    QUnit.test('renders only individual items', function(assert) {
        var ready = assert.async();
        var $container = $('#qunit-fixture');
        var rendered = false;

        assert.expect(21);

        selectionSummaryFactory($container).on('render', function() {
            var $element;
            var $items;
            var config;

            if (rendered) {
                return;
            }
            rendered = true;

            assert.strictEqual(this.update(itemsMock), this, 'The update method returns the component');

            $element = this.getElement();
            $items = $('.selection-summary-list li', $element);
            config = this.getConfig();

            assert.equal(
                $('.resource-selection-summary', $container).length,
                1,
                'Re-rendering replaces the summary instead of appending another one'
            );
            assert.ok(!$element.hasClass('hidden'), 'The summary is visible when items are selected');
            assert.equal(config.count, 3, 'Only instances and items without a type are counted');
            assert.equal(config.visible, true, 'The view data is flagged as visible');
            assert.equal(config.items.length, 3, 'Class, unknown and empty entries are filtered out');
            assert.equal(
                config.items[0].icon,
                'item',
                'The default icon is applied to items without an icon'
            );
            assert.equal(config.items[2].icon, 'test-taker', 'An item icon is preserved');

            assert.equal($items.length, 3, 'Three items are rendered');
            assert.equal($items.eq(0).data('uri'), 'item-1', 'The first item has the correct URI');
            assert.equal($items.eq(1).data('uri'), 'item-2', 'The second item has the correct URI');
            assert.equal($items.eq(2).data('uri'), 'item-3', 'The third item has the correct URI');

            // the test environment's i18n stub does not substitute the %d placeholder,
            // so only the unformatted label and the computed count can be asserted here
            assert.equal(config.countLabel, '%d items', 'The count label is built from the item count');
            assert.ok(
                $('.selection-summary-overview p', $element).text().indexOf('items') > -1,
                'The count label is rendered'
            );
            assert.equal(
                config.sectionTitle,
                'Individual items (%d)',
                'The section title is built from the item count'
            );
            assert.ok(
                $('.container-title h6', $element).text().indexOf('Individual items') > -1,
                'The section title is rendered'
            );
            assert.equal(
                $items.eq(0).find('.selection-summary-item-label').text().trim(),
                'Item 1',
                'The item label is rendered'
            );
            assert.equal(
                $items.eq(0).find('.selection-summary-item-class').text().trim(),
                'Class A',
                'The item class label is rendered'
            );
            assert.equal(
                $items.eq(1).find('.selection-summary-item-class').length,
                0,
                'No class label is rendered when it is not provided'
            );
            assert.ok($items.eq(0).find('a > span').eq(0).hasClass('icon-item'), 'The default icon is rendered');
            assert.ok(
                $items.eq(2).find('a > span').eq(0).hasClass('icon-test-taker'),
                'The custom item icon is rendered'
            );

            this.destroy();
            ready();
        });
    });

    QUnit.test('uses the configured item icon', function(assert) {
        var ready = assert.async();
        var $container = $('#qunit-fixture');
        var rendered = false;

        assert.expect(3);

        selectionSummaryFactory($container, { itemIcon: 'test' }).on('render', function() {
            var $items;

            if (rendered) {
                return;
            }
            rendered = true;

            this.update([
                { uri: 'item-1', label: 'Item 1', type: 'instance' },
                { uri: 'item-2', label: 'Item 2', type: 'instance', icon: 'custom' }
            ]);

            $items = $('.selection-summary-list li', this.getElement());

            assert.equal(this.getConfig().items[0].icon, 'test', 'The configured icon is used as the default');
            assert.ok(
                $items.eq(0).find('a > span').eq(0).hasClass('icon-test'),
                'The configured icon is rendered'
            );
            assert.ok(
                $items.eq(1).find('a > span').eq(0).hasClass('icon-custom'),
                'An item icon takes precedence over the configured icon'
            );

            this.destroy();
            ready();
        });
    });

    QUnit.test('hides when the selection is emptied', function(assert) {
        var ready = assert.async();
        var $container = $('#qunit-fixture');
        var rendered = false;

        assert.expect(11);

        selectionSummaryFactory($container).on('render', function() {
            var $element;

            if (rendered) {
                return;
            }
            rendered = true;

            this.update(itemsMock);
            $element = this.getElement();

            assert.ok(!$element.hasClass('hidden'), 'The summary is visible with a selection');
            assert.equal($('.selection-summary-list li', $element).length, 3, 'Items are rendered');

            assert.strictEqual(this.update([]), this, 'The update method returns the component');
            $element = this.getElement();

            assert.ok($element.hasClass('hidden'), 'The summary is hidden for an empty selection');
            assert.equal(this.getConfig().count, 0, 'The count is reset');
            assert.equal(this.getConfig().visible, false, 'The view data is flagged as not visible');
            assert.equal($('.selection-summary-list li', $element).length, 0, 'Items are removed');

            this.update([{ uri: 'class-1', label: 'Class 1', type: 'class' }]);

            assert.ok(this.getElement().hasClass('hidden'), 'The summary stays hidden for a class-only selection');
            assert.equal(this.getConfig().count, 0, 'Classes are not counted');

            this.update();

            assert.equal(this.getConfig().count, 0, 'Updating without items produces an empty selection');
            assert.ok(this.getElement().hasClass('hidden'), 'The summary stays hidden without items');

            this.destroy();
            ready();
        });
    });

    QUnit.test('update before the first rendering', function(assert) {
        var ready = assert.async();
        var $container = $('#qunit-fixture');
        var rendered = false;
        var instance;

        assert.expect(4);

        instance = selectionSummaryFactory($container);
        instance.update([{ uri: 'item-1', label: 'Item 1', type: 'instance' }]);

        instance.on('render', function() {
            var $element;

            if (rendered) {
                return;
            }
            rendered = true;

            $element = this.getElement();

            assert.equal(this.getConfig().count, 1, 'Data set before rendering is kept');
            assert.ok(!$element.hasClass('hidden'), 'The summary is visible');
            assert.equal($('.selection-summary-list li', $element).length, 1, 'The item is rendered');
            assert.equal(
                $('.selection-summary-item-label', $element).text().trim(),
                'Item 1',
                'The item label is rendered'
            );

            this.destroy();
            ready();
        });
    });

    QUnit.test('setData renders the given view data', function(assert) {
        var ready = assert.async();
        var $container = $('#qunit-fixture');
        var rendered = false;

        assert.expect(6);

        selectionSummaryFactory($container).on('render', function() {
            var $element;

            if (rendered) {
                return;
            }
            rendered = true;

            assert.strictEqual(
                this.setData({
                    items: [{ uri: 'item-1', label: 'Item 1', icon: 'item' }],
                    count: 1,
                    countLabel: '1 items',
                    sectionTitle: 'Individual items (1)',
                    visible: true
                }),
                this,
                'The setData method returns the component'
            );

            $element = this.getElement();

            assert.ok(!$element.hasClass('hidden'), 'The summary is visible');
            assert.equal($('.selection-summary-list li', $element).length, 1, 'The item is rendered');
            assert.equal(
                $('.selection-summary-overview p', $element).text().trim(),
                '1 items',
                'The given count label is rendered'
            );
            assert.equal(
                $('.container-title h6', $element).text().trim(),
                'Individual items (1)',
                'The given section title is rendered'
            );
            assert.equal(this.getConfig().count, 1, 'The view data is stored in the config');

            this.destroy();
            ready();
        });
    });

    QUnit.test('item links do not navigate', function(assert) {
        var ready = assert.async();
        var $container = $('#qunit-fixture');
        var rendered = false;

        assert.expect(3);

        selectionSummaryFactory($container).on('render', function() {
            var $element;
            var itemEvent;
            var listEvent;

            if (rendered) {
                return;
            }
            rendered = true;

            this.update([{ uri: 'item-1', label: 'Item 1', type: 'instance' }]);
            $element = this.getElement();

            itemEvent = $.Event('click');
            $('.selection-summary-list a', $element).trigger(itemEvent);
            assert.ok(itemEvent.isDefaultPrevented(), 'Clicking an item link prevents the default navigation');

            listEvent = $.Event('click');
            $('.selection-summary-list li', $element).trigger(listEvent);
            assert.ok(!listEvent.isDefaultPrevented(), 'Clicking outside an item link is not prevented');
            assert.equal($('.selection-summary-list a', $element).attr('title'), 'Item 1', 'The link title is the label');

            this.destroy();
            ready();
        });
    });

    QUnit.module('Visual');

    QUnit.test('playground', function(assert) {
        var ready = assert.async();
        var $container = $('#visual');
        var rendered = false;

        selectionSummaryFactory($container, { itemIcon: 'item' }).on('render', function() {
            if (rendered) {
                return;
            }
            rendered = true;

            this.update(itemsMock);

            assert.ok(true, 'The playground renders without error');
            assert.equal($('.selection-summary-list li', this.getElement()).length, 3, 'Items are rendered');

            ready();
        });
    });
});
