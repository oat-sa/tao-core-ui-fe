define(['jquery', 'ui/image/ImgStateActive/initHelper'], function ($, initHelper) {
    'use strict';

    QUnit.module('Image picker alternative text');

    ['input', 'textarea'].forEach(function (control) {
        QUnit.test(`${control} receives metadata and preserves replacement confirmation`, function (assert) {
            const originalResourceMgr = $.fn.resourcemgr;
            const originalModal = $.fn.modal;
            const attributes = { src: 'original.png', alt: '' };
            const image = {
                is: name => name === 'img',
                attr: function (name, value) {
                    if (arguments.length > 1) {
                        attributes[name] = value;
                    }
                    return attributes[name];
                }
            };
            const $form = $('<div><input name="src" value="original.png">' +
                `<${control} name="alt"></${control}>` +
                '<button data-role="upload-trigger"></button>' +
                '<div class="change-alt-modal-feedback"><p class="alt-text"></p>' +
                '<button class="save"></button><button class="cancel"></button></div></div>')
                .appendTo('#qunit-fixture');
            const $alt = $form.find('[name=alt]');
            let picker;
            let changes = 0;
            let confirmations = 0;
            $.fn.resourcemgr = function (options) {
                picker = options;
                return this;
            };
            $.fn.modal = function (options) {
                if (typeof options === 'object') {
                    confirmations++;
                }
                return this;
            };
            $alt.on('change', () => changes++);
            try {
                initHelper.initUpload({
                    $form,
                    $original: $('<img>'),
                    element: image,
                    options: { mediaManager: {} },
                    getAssetManager: () => ({ resolve: value => value })
                });
                $form.find('[data-role=upload-trigger]').trigger('click');
                picker.select(null, [{ file: 'first.png', alt: 'Metadata < & 🌍' }]);
                assert.strictEqual($alt.val(), 'Metadata < & 🌍', 'Empty field receives metadata');
                assert.strictEqual(attributes.alt, $alt.val(), 'Model receives the same text');
                assert.strictEqual(changes, 1, 'Selection notifies form bindings');
                picker.select(null, [{ file: 'second.png', alt: 'Replacement' }]);
                assert.strictEqual(confirmations, 1, 'Existing text requires confirmation');
                $form.find('.cancel').trigger('click');
                assert.strictEqual($alt.val(), 'Metadata < & 🌍', 'No keeps the text');
                assert.strictEqual(attributes.src, 'second.png', 'No still keeps the selected image');
                picker.select(null, [{ file: 'third.png', alt: 'Replacement' }]);
                $form.find('.save').trigger('click');
                assert.strictEqual($alt.val(), 'Replacement', 'Yes replaces the text');
                assert.strictEqual(attributes.alt, 'Replacement', 'Yes updates the model');
                assert.strictEqual(changes, 2, 'Replacement notifies form bindings');
                const replacementFile = { file: 'replacement-image.png', alt: '' };
                const expectedReplacement = control === 'input' ? 'replacement image' : '';
                picker.select(null, [replacementFile]);
                assert.ok(
                    $form.find('.alt-text').text().includes(`"${expectedReplacement}"`),
                    'Confirmation offers the control-specific alternative'
                );
                $form.find('.cancel').trigger('click');
                assert.strictEqual($alt.val(), 'Replacement', 'Cancel preserves existing text with missing metadata');
                picker.select(null, [replacementFile]);
                $form.find('.save').trigger('click');
                assert.strictEqual($alt.val(), expectedReplacement, 'Save applies the control-specific alternative');
                assert.strictEqual(attributes.alt, expectedReplacement, 'Save applies the same alternative to the model');
                $alt.val('');
                picker.select(null, [{ file: 'new-image.png', alt: '' }]);
                const expectedAlt = control === 'input' ? 'new image' : '';
                assert.strictEqual($alt.val(), expectedAlt, 'Only legacy inputs receive the filename fallback');
                assert.strictEqual(attributes.alt, expectedAlt, 'The image alternative matches the field');
                $alt.val('');
                picker.select(null, [{ file: 'another-image.png' }]);
                const expectedMissingAlt = control === 'input' ? 'another image' : '';
                assert.strictEqual($alt.val(), expectedMissingAlt, 'Missing metadata follows the control default');
                assert.strictEqual(attributes.alt, expectedMissingAlt, 'Missing metadata updates the model consistently');
            } finally {
                $.fn.resourcemgr = originalResourceMgr;
                $.fn.modal = originalModal;
            }
        });
    });
});
