<script >










    export let values;
export let onChange;
export let fields;
export let onSubmit;
export let errors;
export let title;
export let description;
export let loading;
export let saving;



    function getValue(key) {
if (localValues[key] !== undefined) {
  return localValues[key];
}
return values[key] ?? '';
}
function handleChange(key, value) {
localValues = {
  ...localValues,
  [key]: value
};
onChange?.(key, value);
}
function handleSubmit(e) {
e.preventDefault();
const values = {};
fields.forEach(field => {
  values[field.key] = getValue(field.key);
});
onSubmit?.(values);
}
function getError(key) {
return errors ? errors[key] : '';
}




    let localValues = {};









  </script>

  <div  class="settings-form" >
{#if title }
<h2  class="form-title" >{title}</h2>


{/if}
{#if description }
<p  class="form-description" >{description}</p>


{/if}<form  on:submit="{e => {handleSubmit(e)}}" >
{#each fields as field (field.key)}
<div  class="form-group" ><label  class="form-label" >{field.label}
{#if field.required }
<span  class="required-mark" >*</span>


{/if}</label>
{#if field.description }
<p  class="field-description" >{field.description}</p>


{/if}
{#if field.type === 'boolean' }
<label  class="toggle-field" ><input  type="checkbox"  class="toggle-input"  checked={!!getValue(field.key)}  on:change="{e => {handleChange(field.key, e.target.checked)}}"  disabled={loading || saving}  /><span  class="toggle-slider" ></span></label>


{:else}

{#if field.type === 'select' }
<select  value={getValue(field.key)}  on:change="{e => {handleChange(field.key, e.target.value)}}"  disabled={loading || saving}  class={`form-select ${getError(field.key) ? 'error' : ''}`} ><option  value="" >Select...</option>
{#each field.options as opt (opt.value)}
<option  value={opt.value} >{opt.label}</option>
{/each}
</select>


{:else}

{#if field.type === 'textarea' }
<textarea  value={getValue(field.key)}  placeholder={field.placeholder}  on:change="{e => {handleChange(field.key, e.target.value)}}"  disabled={loading || saving}  class={`form-textarea ${getError(field.key) ? 'error' : ''}`}  rows={4} ></textarea>


{:else}
<input  type={field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : field.type === 'password' ? 'password' : 'text'}  value={getValue(field.key)}  placeholder={field.placeholder}  on:change="{e => {handleChange(field.key, e.target.value)}}"  disabled={loading || saving}  class={`form-input ${getError(field.key) ? 'error' : ''}`}  />

{/if}

{/if}

{/if}
{#if getError(field.key) }
<span  class="field-error" >{getError(field.key)}</span>


{/if}</div>
{/each}
<div  class="form-actions" ><button  type="submit"  class="btn btn-primary"  disabled={loading || saving} >
{#if saving }
Saving...


{:else}
Save Settings

{/if}</button></div></form></div>