<div class="resource-selection-summary xhtml_form {{#unless visible}}hidden{{/unless}}">
    <header class="section-header flex-container-full">
        <h2>{{__ 'Your selection'}}</h2>
    </header>
    <div class="main-container flex-container-main-form">
        <div class="data-container-wrapper flex-container-remaining">
            <section class="data-container selection-summary-panel">
                <header class="selection-summary-overview">
                    <p>{{countLabel}}</p>
                </header>
                <div class="list-container">
                    <div class="container-title">
                        <h6>{{sectionTitle}}</h6>
                    </div>
                    <div class="container-content">
                        <div class="resource-list">
                            <ul class="selection-summary-list">
                                {{#each items}}
                                <li data-uri="{{uri}}">
                                    <a href="#" title="{{label}}">
                                        <span class="icon-{{icon}}"></span>
                                        <span class="selection-summary-item-text">
                                            <span class="selection-summary-item-label">{{label}}</span>
                                            {{#if classLabel}}
                                            <span class="selection-summary-item-class">{{classLabel}}</span>
                                            {{/if}}
                                        </span>
                                    </a>
                                </li>
                                {{/each}}
                            </ul>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    </div>
</div>