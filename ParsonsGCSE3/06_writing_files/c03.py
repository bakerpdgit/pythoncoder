lines = []
# start
for count in range(3):
    name = input("Name: ")
    lines.append(name + "\n")
    lines.append(name) #distractor
# end
file = open("team.txt", "w")
# start
file.writelines(lines)
file.close()
file.write(lines) #distractor
# end
