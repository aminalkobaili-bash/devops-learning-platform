## Зачем нужен Vagrant

Vagrant создаёт воспроизводимое окружение для виртуальных машин. В `Vagrantfile` хранятся базовый образ ВМ (box), провайдер, ресурсы, сеть и шаги настройки. VirtualBox, например, запускает виртуальную машину. Vagrant управляет ею командами. Виртуальная машина загружает собственное ядро и позволяет учиться SSH, systemd и сетям. Контейнеры внутри Linux используют ядро этой ВМ.

~~~mermaid
graph LR
  V["Vagrantfile"] --> VU["vagrant up"]
  VU --> P["Провайдер: VirtualBox"]
  P --> VM["Linux-ВМ: SSH и systemd"]
  VM --> D["Docker Engine"]
  D --> C["Compose-проект или узел Swarm"]
~~~

## Напиши Vagrantfile

Для примера нужны установленные Vagrant и VirtualBox и доступный для твоей архитектуры box. Пример рассчитан на VirtualBox с x86-64. Создай отдельную папку и файл `Vagrantfile` без расширения.

~~~ruby
Vagrant.configure("2") do |config|
  config.vm.box = "bento/ubuntu-24.04"
  config.vm.hostname = "devops-lab"

  config.vm.provider "virtualbox" do |vb|
    vb.memory = 2048
    vb.cpus = 2
  end
end
~~~

`config.vm.box` выбирает базовую ОС. Блок provider задаёт ресурсы. `vagrant up --provider=virtualbox` создаёт и запускает машину, `vagrant status` показывает её состояние, `vagrant ssh` открывает терминал внутри. В гостевой системе проверь `hostname`, `uname -r` и `ip -br a`. После выхода через `exit` можно остановить ВМ через `vagrant halt`. Изменения внутри сохраняются при остановке. `vagrant destroy` удаляет ВМ и её локальные данные.

## Как связать с Docker

Установи Docker Engine и Compose в гостевой Ubuntu по инструкции для её версии. Повтори Compose-практикум внутри машины: файл и процессы остаются в гостевой ОС. Если приложение публикует порт только на loopback, проверяй его после vagrant ssh. Для доступа с хоста настрой проброс порта отдельно. Когда понадобится несколько узлов Swarm, подними несколько ВМ с разными именами и адресами в одной учебной сети. Vagrant можно пропустить, когда Docker Desktop уже подходит для одного локального Compose-проекта.
