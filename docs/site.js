const stages = document.querySelectorAll('.stages button');
const routes = [['Apex', 5, 3], ['REST', 9, 5], ['Lightning', 3, 1]];
function showRun(index) {
  const fault = index === 1;
  stages.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  document.querySelector('.replay').classList.toggle('fault', fault);
  document.querySelector('#count').textContent = fault ? '9 failed' : '17 passed';
  document.querySelector('#date').textContent = fault ? 'Due in 2 days' : 'Due tomorrow';
  document.querySelector('#detail').textContent = [
    'The original rule scheduled kickoff for tomorrow.',
    'Expected tomorrow. The saved Task was one day late.',
    'The one-day rule passed the same checks after repair.'
  ][index];
  document.querySelector('#rows').innerHTML = routes.map(([name, total, failures]) => {
    const missed = fault ? failures : 0;
    const cells = '<b></b>'.repeat(total - missed) + '<b class="failed"></b>'.repeat(missed);
    return `<div class="row"><span>${name}</span><div class="cells" aria-hidden="true">${cells}</div>
      <span>${fault ? missed : total}/${total} ${fault ? 'failed' : 'passed'}</span></div>`;
  }).join('');
}
stages.forEach((button, i) => button.addEventListener('click', () => showRun(i)));
showRun(1);

const copy = document.querySelector('#copy');
const command = document.querySelector('.command code');
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(command.textContent);
    copy.textContent = 'Copied!';
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(command);
    copy.textContent = 'Select & copy';
  }
  setTimeout(() => { copy.textContent = 'Copy'; }, 2500);
});