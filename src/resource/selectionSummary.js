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

import _ from 'lodash';
import __ from 'i18n';
import component from 'ui/component';
import selectionSummaryTpl from 'ui/resource/tpl/selectionSummary';
import 'ui/resource/css/selector.css';

const defaultItemIcon = 'item';

function buildViewData(items, config) {
    const itemIcon = (config && config.itemIcon) || defaultItemIcon;
    const list = _.filter(items || [], function(item) {
        return item && item.type !== 'class' && (item.type === 'instance' || !item.type);
    }).map(function(item) {
        return _.defaults({}, item, {icon: itemIcon});
    });
    const count = list.length;

    return {
        items: list,
        count: count,
        countLabel: __('%d items', count),
        sectionTitle: __('Individual items (%d)', count),
        visible: count > 0
    };
}

/**
 * @param {jQueryElement} $container
 * @param {Object} config
 * @param {Function} [config.onClear]
 * @param {Function} [config.onUnselect] - (uri) => void
 * @param {String} [config.itemIcon]
 * @returns {component}
 */
export default function selectionSummaryFactory($container, config) {
    const summaryApi = {
    /**
     * @param {Object} viewData
     * @returns {component}
     */
        setData(viewData) {
            this.config = _.assign({}, this.config, viewData);

            if (!this.is('rendered')) {
                return this;
            }

            const $host = this.getContainer();
            if ($host && $host.length) {
                this.config.replace = true;
                this.render($host);
            }

            return this;
        },

        /**
     * @param {Object[]} items - selected resources metadata
     */
        update(items) {
            return this.setData(buildViewData(items, this.getConfig()));
        }
    };

    const summary = component(summaryApi, _.defaults({replace: true}, config || {}))
    .setTemplate(selectionSummaryTpl)
    .on('init', function onInit() {
        this.render($container);
    })
    .on('render', function onRender() {
        const $element = this.getElement();

        $element.off('click.selectionSummary');
        $element.on('click.selectionSummary', '.selection-summary-list a', function onItemClick(e) {
            e.preventDefault();
        });
    });

    _.defer(() => summary.init(summary.getConfig()));

    return summary;
}