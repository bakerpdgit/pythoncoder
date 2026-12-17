day = input("Day: ")
distance = float(input("Distance in km: "))
line = day + ": " + "{:.1f}".format(distance) + " km\n"
# start
file = open("log.txt", "a")
file.write(line)
file.close()
file = open("log.txt", "w") #distractor
# end
print("Logged")
