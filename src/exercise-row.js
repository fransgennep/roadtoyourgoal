// Single checkbox row component shared by walking and running variations.
window.RTYGExerciseRow = function({name,checked,value}) {
 const label=document.createElement('label');label.className='rtyg-admin-checkbox rtyg-library-choice';
 const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=Boolean(checked);
 if(value!==undefined)checkbox.value=value;
 const text=document.createElement('span');text.className='rtyg-library-choice-text';text.textContent=name;
 label.append(checkbox,text);
 return {label,checkbox,text};
};
