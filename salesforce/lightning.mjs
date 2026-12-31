import { chromium } from 'playwright';

export async function lightning(org, fixture) {
  const browser = await chromium.launch({headless:true});
  let step = 'sign-in';
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    page.setDefaultTimeout(30000);
    await page.goto(await org.login(), {waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForURL(u=>u.hostname.endsWith('.lightning.force.com') || u.hostname.endsWith('.lightning.salesforce.com'), {timeout:60000});
    step = 'open opportunity';
    const origin = new URL(page.url()).origin;
    const path = origin+'/lightning/r/Opportunity/'+fixture.id;
    await page.goto(path+'/edit',{waitUntil:'domcontentloaded'});
    step = 'stage selector';
    const dialog = page.getByRole('dialog').filter({has:page.getByRole('button',{name:'Save',exact:true})}).last();
    const stage = dialog.getByRole('combobox',{name:/^\*?\s*Stage$/i});
    await stage.click();
    step = 'choose won';
    await page.getByRole('option',{name:org.won,exact:true}).click();
    step = 'save';
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    step = 'reopen saved opportunity';
    await page.goto(path+'/view',{waitUntil:'domcontentloaded'});
    await page.getByText(fixture.name,{exact:true}).first().waitFor();
    await page.getByRole('tab',{name:'Details',exact:true}).first().click();
    step = 'read saved stage in Details';
    await page.locator('records-record-layout-item[field-label="Stage"]').getByText(org.won,{exact:true}).first().waitFor();
  } catch {
    throw Error('Lightning could not complete step: '+step);
  } finally { await browser.close(); }
}
