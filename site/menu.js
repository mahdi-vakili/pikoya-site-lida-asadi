const menuButton = document.getElementById('toggle')
const navigation = document.getElementById('menu')

function showMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open))
  navigation.classList.toggle('open', open)
}

document.addEventListener('click', event => {
  showMenu(menuButton.contains(event.target) && !navigation.classList.contains('open'))
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    showMenu(false)
    menuButton.focus()
  }
})
document.addEventListener('focusin', event => {
  if (!event.target.closest('header')) showMenu(false)
})
