file = open("names.txt", "r")
count = 0
# start
for line in file:
    count = count + 1
    print(str(count) + ". " + line.strip())
file.close()
    print(str(count) + ". " + line) #distractor
# end
