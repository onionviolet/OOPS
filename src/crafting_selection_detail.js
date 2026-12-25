// Stable inspection for native material/part recipes. The native tooltip is
// the existing authoritative result/quality supplier, not a second formula.
// Selection and commitment stay with the original exact-key picker controls.
import {descriptionCopy} from './shell_item_description.js';

/** What the detail says before a material is picked: with nothing to pick, that is the thing to say. */
export const emptyMaterialWords = count => count ? 'Select a material to review the result and its quality.' : 'You haven’t found anything to make this from yet.';
export const resultRange = (low,high) => low===high ? String(low) : low+' - '+high;

export function renderCraftingSelection(root, {selection, row, products, title}) {
    const identity = selection ? `${selection.category}/${selection.subcategory}/${selection.recipe_id}` : '';
    const scroll = root.dataset.selectionIdentity === identity ? root.querySelector('.craft_detail_body')?.scrollTop || 0 : 0;
    root.dataset.selectionIdentity = identity;
    root.replaceChildren();
    const doc = root.ownerDocument;
    const el = (tag, text, className) => {
        const n = doc.createElement(tag);
        if(text) n.textContent = text;
        if(className) n.className = className;
        return n;
    };
    const body = el('div', '', 'craft_detail_body');
    body.append(el('h3', title || selection?.recipe_id || 'Inspect the work', 'craft_detail_title'));
    if(!row) {
        body.append(el('p', 'Open a recipe, then select exact materials or parts to review its result. Selection spends nothing.'));
    } else {
        // Clothing and trinkets share the Equipment tab with assembled gear.
        // Their result comes from one material, not a set of equipped parts.
        const assembly = selection.subcategory === 'equipment' && !row.classList.contains('clothing_recipe') && !row.querySelector('.selectable_material');
        // Native assembly choices were pointer-only divs. Keep their existing
        // selection/commit listeners and give keyboard users the same route.
        for(const control of row.querySelectorAll('.selectable_component, .recipe_creation_button, .craft_ammount_button')) {
            control.tabIndex = 0;
            control.setAttribute('role', 'button');
            if(!control.dataset.craftKeyBound) {
                control.dataset.craftKeyBound = 'true';
                control.addEventListener('keydown', event => {
                    if((event.key === 'Enter' || event.key === ' ') && event.target === control) {
                        event.preventDefault(); event.stopPropagation(); control.click();
                    }
                });
            }
        }
        const material = selection.material_key ? [...row.querySelectorAll('.selectable_material')].find(n => n.dataset.item_key === selection.material_key) : row.querySelector('.selected_material');
        if(selection.stockChanged){
            const note=el('p','The available lots changed. Review them again. Nothing was spent.');
            note.setAttribute('role','status');
            body.append(note);
        }
        if(products?.length){
            body.append(el('p','Made and added to your bag.'));
            for(const product of products){
                const inspect=el('button',`Inspect ${product.name} · ${product.quality}%`+(product.count>1?' ×'+product.count:''));
                inspect.type='button';
                inspect.dataset.inspectCarried=product.key;
                body.append(inspect);
            }
            if(!material){
                root.append(body);
                return;
            }
        }
        const cut=material?.dataset.cutGrade!=null;
        if(cut)body.firstElementChild.textContent=material.querySelector('.recipe_comp_name').textContent;
        else body.append(el('p', assembly ? 'Choose a part for each role. Create spends the selected parts.' :
            material ? 'Reviewing costs nothing. Craft 1 spends the material shown below.' : emptyMaterialWords(row.querySelectorAll('.selectable_material').length)));
        const selected = assembly ? [...row.querySelectorAll('.selected_component')] : material ? [material] : [];
        const facts = el('div', '', 'craft_selection_facts');
        facts.dataset.craftSelectedInputs = '';
        for(const part of selected) facts.append(el('p', part.querySelector('.recipe_comp_name')?.textContent || [...part.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim()));
        if(!cut)body.append(facts);
        const source = assembly ? row.querySelector('.recipe_creation_button > .recipe_tooltip') : material?.querySelector('.recipe_tooltip');
        const result = el('div', '', 'craft_detail_result');
        result.dataset.craftSelectionResult = '';
        if(source) {
            result.innerHTML = source.innerHTML;
            // The input name is already above. Apply the same deduplication
            // and optional component facts as the actual item sheet.
            const gear=material&&result.querySelector('.recipe_result');
            if(gear&&row.classList.contains('clothing_recipe'))gear.replaceChildren(descriptionCopy(gear));
        }
        else if(assembly) result.textContent = 'Choose parts to see the result.';
        else if(selection.material_key) result.textContent = 'That lot is gone. Choose another material.';
        body.append(result);
    }
    root.append(body);
    body.scrollTop = scroll;
}
